const assert = require("node:assert/strict");
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports = async ({ win, open, app, list, close }) => {
  const server = require("node:http").createServer((req, res) => {
    if (req.url === "/download") {
      res.setHeader("Content-Disposition", 'attachment; filename="record.txt"');
      res.end("download fixture");
      return;
    }
    res.setHeader("content-type", "text/html");
    res.end('<title>Test</title><a href="/second">Next</a>');
  });
  win.webContents.on("console-message", (d) => {
    if (d.level === "error") console.log(d.message);
  });
  const run = (js) => win.webContents.executeJavaScript(js);
  const wait = async (fn) => {
    for (let i = 0; i < 450; i++) {
      if (await fn()) return;
      await pause(100);
    }
    throw Error("Timeout " + fn);
  };
  try {
    await wait(() => run("document.querySelectorAll('article').length===7"));
    require("node:fs").writeFileSync(
      require("node:path").join(app.getPath("temp"), "better-test.png"),
      (await win.webContents.capturePage()).resize({ width: 820 }).toPNG(),
    );
    for (const page of [
      "World research",
      "Compare",
      "Atlas",
      "Daily life",
      "Weights",
      "Workspaces",
      "Discover",
    ]) {
      await run("go('" + page + "')");
      await pause(250);
      const marker = {
        "World research": "#globe",
        Compare: ".grid",
        Atlas: "svg",
        Weights: "[data-set=weights]",
        Workspaces: "#notes",
        Discover: "article",
        "Daily life": "h3",
      }[page];
      assert.ok(
        await run("!!document.querySelector('#body " + marker + "')"),
        page,
      );
      assert.ok(
        await run("document.getElementById('body').innerText.length>30"),
        page,
      );
    }
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const url = "http://127.0.0.1:" + server.address().port;
    const a = open(url),
      wc = a.view.webContents;
    await wait(() => list("History").length);
    assert.equal(
      await wc.executeJavaScript("typeof bb+typeof require"),
      "undefinedundefined",
    );
    await wc.executeJavaScript("document.querySelector('a').click()");
    await wait(() => list("History").length === 2);
    await run("bb.call('mark',{group:'Research'})");
    assert.equal(list("Bookmarks")[0].group, "Research");
    const dialog = require("electron").dialog;
    const filePath = require("node:path").join(
      app.getPath("userData"),
      "roundtrip.json",
    );
    dialog.showSaveDialog = async () => ({ filePath });
    dialog.showOpenDialog = async () => ({ filePaths: [filePath] });
    await run(
      "bb.call('export',{...session(),notes:'Verified',links:['file:///invalid','https://example.org/']})",
    );
    const result = await run("bb.call('import')");
    assert.equal(result.notes, "Verified");
    assert.deepEqual(result.links, ["https://example.org/"]);
    await run("bb.call('save',{...session(),name:'Trial'})");
    assert.equal(list("Workspaces")[0].name, "Trial");
    const downloadPath = filePath + ".txt";
    wc.session.once("will-download", (_, item) =>
      item.setSavePath(downloadPath),
    );
    wc.downloadURL(url + "/download");
    await wait(() => list("Downloads").length > 0);
    assert.equal(list("Downloads")[0].status, "completed");
    assert.equal(
      require("node:fs").readFileSync(downloadPath, "utf8"),
      "download fixture",
    );
    console.log("Download saved and logged");
    {
      // Evidence capture and cases, through the real buttons.
      const downloads = list("Downloads").length;
      await run("go('Cases')");
      await wait(() => run("!!$('caseName')"));
      await run("$('caseName').value='Harbour check';document.querySelector('[data-do=caseNew]').click()");
      await wait(() => run("!!$('entityLabel')"));
      await run("bb.call('select',{id:1})");
      await wait(() => run("!$('capture').disabled"));
      await run("$('capture').click()");
      await wait(() => run("$('capture').textContent.startsWith('Capture') && $('capture').textContent!=='Capture'"));
      assert.equal(await run("$('capture').title"), "Captured");
      assert.equal(list("Downloads").length, downloads, "saving a page is not a download");
      await run("bb.call('select',{id:0})");
      await run("go('Cases')");
      const add = (type, label, extra) =>
        run("$('entityType').value='" + type + "';$('entityLabel').value='" + label + "';" + extra + "document.querySelector('[data-do=caseEntity]').click()");
      await wait(() => run("document.querySelectorAll('.capture').length===1"));
      await add("Person", "Ana", "");
      await wait(() => run("document.querySelectorAll('.entity').length===1"));
      await add("Place", "Pier", "$('entityDate').value='2024-03-01';$('entityLat').value='13.1';$('entityLon').value='80.3';");
      await wait(() => run("!!$('linkLabel')"));
      await run("$('caseNotes').value='unsaved draft';$('linkLabel').value='seen at';document.querySelector('[data-do=caseLink]').click()");
      await wait(() => run("$('toast').textContent.includes('cite at least one capture')"));
      await run("document.querySelector('input[name=cite]').click();document.querySelector('[data-do=caseLink]').click()");
      await wait(() => run("document.querySelectorAll('.link-row').length===1"));
      assert.equal(await run("$('caseNotes').value"), "unsaved draft");
      assert.ok(await run("!!document.querySelector('#caseMap circle') && document.querySelector('.caseTimeline').children.length===2"));
      await run("document.querySelector('[data-do=caseImage]').click()");
      await wait(() => run("document.querySelector('.capture img')?.naturalWidth>0"));
      await run("document.querySelector('[data-do=caseVerify]').click()");
      await wait(() => run("document.querySelector('.capture .result').textContent.includes('page.mhtml: unchanged')"));
      const data = await run("bb.call('cases')");
      const folder = require("node:path").join(app.getPath("userData"), "evidence", data.captures[0].id);
      const fs = require("node:fs");
      assert.ok(fs.readFileSync(require("node:path").join(folder, "page.mhtml"), "utf8").includes("multipart/related"));
      fs.appendFileSync(require("node:path").join(folder, "page.mhtml"), "x");
      await run("document.querySelector('[data-do=caseVerify]').click()");
      await wait(() => run("document.querySelector('.capture .result').textContent.includes('page.mhtml: changed')"));
      await run("go('Discover')");
      await run("go('Cases')");
      await wait(() => run("document.querySelectorAll('.link-row').length===1"));
      await win.webContents.capturePage();
      win.webContents.invalidate();
      await pause(500);
      fs.writeFileSync(require("node:path").join(app.getPath("temp"), "bb-cases.png"), (await win.webContents.capturePage()).toPNG());
      console.log("Evidence capture and cases passed");
      await run("go('Discover')");
    }
    {
      // Cross-reference from an open article, with canned feeds.
      const real = global.fetch;
      global.fetch = async (u) =>
        new URL(u).hostname === "news.google.com"
          ? new Response('<rss><item><title>Harbour test story - Fox News</title><link>https://news.google.com/x</link><source url="https://www.foxnews.com">Fox News</source></item></rss>')
          : new Response("Please limit requests");
      await run("bb.call('select',{id:1})");
      await wait(() => run("!$('crossref').disabled"));
      await run("$('crossref').click()");
      await wait(() => run("!!document.querySelector('.spectrum')"));
      assert.equal(await run("$('newsQuery').value"), "Test");
      assert.ok(await run("document.querySelector('[data-lean=Right]').innerText.includes('Harbour test story')"));
      assert.ok(await run("$('body').innerText.includes('GDELT said')"));
      await wait(() => run("$('ticker').querySelectorAll('button').length>0"));
      await run("document.querySelector('[data-do=newsFilter][data-v=Right]').click()");
      await wait(() => run("document.querySelectorAll('.spectrum article').length===1"));
      global.fetch = real;
      await run("go(\"God's Eye\")");
      await wait(() => run("$('body').innerText.includes('Bilawal Sidhu')"));
      console.log("Cross-reference and globe page passed");
      await run("go('Discover')");
    }
    const b = open(url + "/private", true);
    await wait(() => b.title === "Test");
    assert.equal(list("History").length, 2);
    assert.notEqual(wc.session, b.view.webContents.session);
    await run("bb.call('split',{id:1})");
    assert.ok(a.view.getBounds().width < 800 && a.view.getBounds().x > 0);
    close(b.id);
    close(a.id);
    if (process.env.BB_LIVE) {
      await run("go('World research'); $('resolve').click()");
      await wait(() => run("!!document.querySelector('#choices button')"));
      await run(
        "document.querySelector('#choices button').click();$('trendTab').click();$('first').value='2023';$('last').value='2024';$('annual').click()",
      );
      await wait(() =>
        run("document.querySelectorAll('#annualResults article').length===2"),
      );
      await run(
        "$('termFilter').value='Premier League';$('termFilter').dispatchEvent(new Event('input'))",
      );
      assert.ok(
        await run("document.querySelectorAll('#trajectory th').length===3"),
      );
      assert.ok(
        await run(
          "$('annualResults').innerText.includes('Indian Premier League')",
        ),
      );
      await run(
        "$('historyTab').click();$('fromYear').value='900';$('nearby').click()",
      );
      await wait(() =>
        run("!!document.querySelector('#plot circle[data-ids]')"),
      );
      await run(
        "document.querySelector('#records [data-do=connections]').click()",
      );
      await wait(() => run("!!document.querySelector('#graph [data-next]')"));
      await run(
        "document.querySelector('#graph [data-next]').dispatchEvent(new MouseEvent('click',{bubbles:true}))",
      );
      await wait(() =>
        run("!!document.querySelector('#graph [data-do=ancestor]')"),
      );
      await run("$('exportWorld').click()");
      await wait(() =>
        run(
          "!$('toast').hidden && $('toast').textContent==='Records exported'",
        ),
      );
      assert.ok(
        JSON.parse(require("node:fs").readFileSync(filePath)).rows.length > 0,
      );
      console.log("Live trends, geocoding, map and connections passed");

      await run("$('printTab').click();$('booksSearch').click()");
      await wait(() =>
        run("document.querySelectorAll('#chart polyline').length===2"),
      );
      await run("$('historyTab').click();$('useWorld').click()");
      await wait(() =>
        run(
          "page==='Local records'&&!!p.collection&&!!document.querySelector('#body article')",
        ),
      );
      await run(
        "document.querySelector('[data-do=route]').click();const form=document.querySelector('.routeForm');for(const [k,v] of Object.entries({citation:'Fixture',published:'Test',claim:'Test',sourcePlace:'Test',limitations:'Test',journey:'Site | 1',url:'https://example.com/'}))form.elements[k].value=v;form.requestSubmit()",
      );
      await wait(() =>
        run(
          "document.querySelector('#body').textContent.includes('Scenario compatibility')",
        ),
      );
      await run("bb.call('export',session())");
      assert.ok(
        JSON.parse((await run("bb.call('import')")).p.collection).rows.length,
      );
      await run("go('Compare')");
      await wait(() =>
        run("!!document.querySelector('[data-collection=compare]')"),
      );
      await run("document.querySelector('[data-do=pinLens]').click()");
      await wait(() =>
        run("document.querySelector('.multi')?.children.length===3"),
      );
      await run("bb.call('export',session())");
      assert.equal((await run("bb.call('import')")).pins.length, 1);
      await run("go('Assistant')");
      await wait(() => run("!!document.querySelector('[data-do=brief]')"));
      await run("document.querySelector('[data-do=brief]').click()");
      await wait(() => run("!!document.querySelector('#output h2')"));
      await run("go('Atlas')");
      await wait(() => run("!!$('loadBorders')"));
      await run("$('loadBorders').click()");
      await wait(() => run("!!document.querySelector('#territories path')"));
      assert.ok(await run("$('borderStatus').textContent.includes('1200')"));
      await win.webContents.capturePage();
      win.webContents.invalidate();
      await pause(1300);
      require("node:fs").writeFileSync(
        require("node:path").join(app.getPath("temp"), "bb-map.png"),
        (await win.webContents.capturePage()).resize({ width: 850 }).toPNG(),
      );
      console.log("Live collection, comparison and dated atlas passed");
      await run("go('Archives')");
      await wait(() => run("!!$('connector')"));
      await run(
        "$('connector').value='art';$('term').value='Rome';document.querySelector('[data-do=archive]').click()",
      );
      await wait(() => run("!!document.querySelector('#output img')"));
      await run(
        "const image=document.querySelector('#output img');image.closest('details').open=true;image.loading='eager'",
      );
      await wait(() =>
        run("document.querySelector('#output img')?.naturalWidth>0"),
      );
      console.log("Live art viewer and local evidence review passed");
      const live = open("https://example.com/");
      await wait(() => live.title === "Example Domain");
      await run("$('permissions').click()");
      await wait(() =>
        run("!!document.querySelector('dialog[open] input[type=checkbox]')"),
      );
      await run(
        "document.querySelector('dialog[open] input[value=notifications]').click();document.querySelector('dialog[open] button[value=ok]').click()",
      );
      await wait(() => live.permissions.includes("notifications"));
      await pause(300);
      close(live.id);
      console.log("Live HTTPS passed");
      await run("go('Discover');$('reset').click()");
      await wait(() =>
        run("document.querySelectorAll('#body article').length===7"),
      );
      await run(
        "for(const [k,v] of [['year','1973'],['location','Chicago'],['setting','Urban'],['literacy','Limited']]){const field=document.querySelector('[data-set=p][data-key='+k+']');field.value=v;field.dispatchEvent(new Event('input',{bubbles:true}));field.dispatchEvent(new Event('change',{bubbles:true}))}",
      );
      await wait(() =>
        run(
          "!!p.collection&&snapshotOf(p).to===1973&&$('body').innerText.includes('Ragtime on the radio')",
        ),
      );
      assert.equal(await run("$('time').value"), "1973");
      assert.ok(
        await run(
          "!$('body').innerText.includes('Kaveri')&&p.setting==='Urban'&&p.literacy==='Limited'",
        ),
      );
      await win.webContents.capturePage();
      win.webContents.invalidate();
      await pause(500);
      require("node:fs").writeFileSync(
        require("node:path").join(app.getPath("temp"), "bb-chicago.png"),
        (await win.webContents.capturePage()).resize({ width: 900 }).toPNG(),
      );
      console.log("Chicago 1973", await run("snapshotOf(p).rows.length"));
      await run("$('later').click()");
      await wait(() =>
        run(
          "!!p.collection&&snapshotOf(p).to===1974&&!!document.querySelector('#body article')",
        ),
      );
      console.log("Chicago 1974", await run("snapshotOf(p).rows.length"));
      await run("$('earlier').click()");
      await wait(() =>
        run(
          "!!p.collection&&snapshotOf(p).to===1973&&$('body').innerText.includes('Ragtime on the radio')",
        ),
      );
      console.log("Direct Chicago controls passed");
    } else {
      // No remote records. All four channels must still be usable with the local Chicago sources.
      global.fetch = async (url) => {
        switch (new URL(url).hostname) {
          case "geocoding-api.open-meteo.com":
            return Response.json({ results: [{ name: "Chicago", admin1: "Illinois", latitude: 41.88, longitude: -87.63 }] });
          case "query.wikidata.org":
            return Response.json({ results: { bindings: [] } });
          case "archive.org":
            return Response.json({ response: { docs: [], numFound: 0 } });
          default:
            throw Error("Unexpected offline request");
        }
      };
      await run("Object.assign(p,{location:'Chicago',year:'1973',from:'',to:'',collection:'',point:''});go('Discover')");
      await wait(() => run("!!p.collection && snapshotOf(p).rows.length===0"));
    }
    {
      await wait(() => run("document.querySelector('.lifeCounts')?.innerText.includes('13 source notes')"));
      await run("go('Daily life')");
      await wait(() => run("document.querySelectorAll('details.dailyTopic').length >= 5"));
      assert.equal(await run("Array.from(document.querySelectorAll('.dailyTopic summary strong')).some(el=>el.textContent.startsWith('Education'))"), true);
      await run("go('Profile')");
      await wait(() => run("!!$('personForm')"));
      await run(
        "document.querySelector('[data-person=name]').value='Test student';document.querySelector('[data-medium=Radio]').value='None';document.querySelector('[data-v=School]').click();const school=$('events').lastElementChild;school.querySelector('[data-person=name]').value='University of Chicago';school.querySelector('[data-person=start]').value='1971';school.querySelector('[data-person=years]').value='4';school.querySelector('[data-person=subjects]').value='Statistics, economics';document.querySelector('[data-do=lifeSave]').click()",
      );
      await wait(() => run("config.profiles.length===1"));
      async function captureLife(name) {
        await win.webContents.capturePage();
        win.webContents.invalidate();
        await pause(400);
        require("node:fs").writeFileSync(
          require("node:path").join(app.getPath("temp"), name + ".png"),
          (await win.webContents.capturePage()).resize({ width: 900 }).toPNG(),
        );
      }
      await captureLife("bb4-profile");
      await run("document.querySelector('[data-do=lifeMap]').click()");
      await wait(() => run("!!document.querySelector('.topicNet g')"));
      await captureLife("bb4-map");
      await run("document.querySelector('[data-v=\"subject:statistics\"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))");
      await wait(() => run("$('body').innerText.includes('Profile history and records mentioning this subject')"));
      assert.ok(await run("document.querySelector('.learning').innerText.includes('University of Chicago')"));
      await run("document.querySelector('[data-v=event1]').click()");
      await wait(() =>
        run(
          "document.querySelector('#body').textContent.includes('institution matches')",
        ),
      );
      await run("bb.call('export',session())");
      assert.equal(
        JSON.parse((await run("bb.call('import')")).p.life).events[1].years,
        4,
      );
      await run(
        "go('Profile');$('memoryTitle').value='Test journal';$('memoryTopic').value='Mathematics';document.querySelector('[data-do=lifeMemory]').click()",
      );
      await wait(() => run("currentPerson().encounters?.length===1"));
      await run("go('Discover')");
      await wait(() => run("!!document.querySelector('[data-v=Personal]')"));
      await run("document.querySelector('[data-v=Personal]').click()");
      await wait(() =>
        run(
          "!!document.querySelector('.story')&&document.querySelector('.story').innerText.includes('Test journal')",
        ),
      );
      console.log("Life history, recorded encounters and knowledge map passed");
    }
    console.log("Desktop smoke passed");
    app.exit(0);
  } catch (err) {
    console.error(err);
    app.exit(1);
  }
};
