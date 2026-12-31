import {createHash} from 'node:crypto';
import {counts, scores, recordings, cases} from "../publication-v1.mjs";
import metadata from "../../reports/metadata.json" with {type:"json"};
import { test, expect } from '@playwright/test';

test.beforeEach(async ({page},info)=>{
  await page.addInitScript(lang=>localStorage.setItem('livestage-language',lang),info.project.metadata.language);
  // The same tests run on the public site after a release. Keep them out of the visitor counts.
  await page.context().route(/^https:\/\/(?:cloud|gateway)\.umami\.is\//,route=>route.abort());
});

test('Open every study in the selected language', async ({page}, info)=>{
  test.setTimeout(60_000);
  const {language} = info.project.metadata;
  const response = await page.request.get('/results/reports.json');
  expect(response.ok()).toBeTruthy();
  const articles = (await response.json()).length;
  expect(articles).toBeGreaterThan(0);
  const errors = [];
  page.context().on('weberror',e=>errors.push(e.error().message));
  page.context().on('response',r=>{if(r.status()>=400)errors.push(r.url())});

  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang',language);
  const seen = new Set();
  const zh = language==='zh';
  const cards = page.locator('#blog .article-card');
  await expect(page.locator('#reports')).toHaveCount(0);
  await expect(cards).toHaveCount(1);
  const original = cards.first();
  await expect(original).toHaveAttribute('data-report','freefall-vs-skydive');
  await expect(original.locator('.article-topic')).toHaveText(zh ? '电脑任务 · 浏览器任务 · 打断处理' : 'Computer Tasks · Browser Tasks · Interruption Handling');
  await expect(original.locator('h3 a')).toHaveAttribute('href',zh?'https://yours.lexmount.cn/artifact-site/s/akkNHIVdQZv_':'https://yours.page/s/XEw5CvmHiuOE');

  const actions=page.locator('.getting-started article');
  await expect(actions).toHaveCount(3);
  await expect(actions.locator(':scope > svg')).toHaveCount(3);
  for(const group of [actions]){
    const boxes=await group.evaluateAll(nodes=>nodes.map(node=>{
      const rect=node.getBoundingClientRect();
      return {x:rect.left,y:rect.top,right:rect.right,bottom:rect.bottom};
    }));
    if(info.project.name.startsWith('phone')){
      expect(boxes[1].y).toBeGreaterThan(boxes[0].bottom);
    } else {
      expect(boxes[1].x).toBeGreaterThan(boxes[0].right);
      expect(new Set(boxes.map(box=>box.y)).size).toBe(1);
    }
  }
  expect(await original.locator('.article-topic a').evaluateAll(links => links.map(link => link.getAttribute('href'))))
    .toEqual(['?track=browser', '?track=browser-tasks', '?track=interruption']);
  for(const tag of await original.locator('.article-tags a').all())await expect(tag).toBeVisible();
  const links = card => card.locator('.article-tags a').evaluateAll(nodes=>nodes.map(link=>link.getAttribute('href')));
  const first = await links(original);
  const benchmarks = Object.values(metadata.reports).filter(r=>r.version).map(r=>"?benchmark="+r.benchmarkIds[0]);
  expect(first).toHaveLength(5);
  expect(benchmarks).toHaveLength(8);
  for (const href of benchmarks) {
    await page.goto(new URL(href,page.url()).href);
    const link = page.locator('.detailed-results');
    await expect(link).toBeVisible();
    await expect(cards).toHaveCount(Number(first.includes(href)));
    await expect(page.locator('#reports .article-card').first().locator('.article-tags a').first()).toBeVisible();
    if(first.includes(href))await expect(page.locator('.evaluation-articles h2')).toHaveText(zh?['博客','评测报告']:['Blog','Reports']);
    const source = (await link.getAttribute('href')).split('/')[2];
    const opened = page.waitForEvent('popup');
    await link.click();
    await checkStudy(await opened,source,await link.getAttribute('href'));
  }
  await page.goto('/');

  async function checkStudy(page,source,url) {
    seen.add(source);
    expect(url).toBe(`/studies/${source}/${language}/index.html`);
    await expect(page).toHaveURL(new RegExp(`/studies/${source}/${language}/(?:index(?:\\.html)?)?$`));
    await expect(page.locator('html')).toHaveAttribute('lang',language);
    await expect(page).toHaveTitle(language==='zh' ? /^概览 · / : /^Overview · /);
    if (source === 'macarena') {
      await expect(page.locator('body')).toContainText('Lexmount CUA');
      await expect(page.locator('body')).toContainText('46/49 (93.9%)');
      await expect(page.locator('body')).toContainText('openJiuwen');
      await expect(page.locator('body')).toContainText('42/49 (85.7%)');
    } else {
      await expect(page.locator('body')).toContainText('Skydive');
      if (source === 'game-bench') {
        await expect(page.locator('body')).toContainText('36/50 (72.0%)');
        await expect(page.locator('body')).toContainText('73.4/100');
        for (const score of ['8/50 (16.0%)','22.3/100','14/50 (28.0%)','37.2/100']) await expect(page.locator('body')).toContainText(score);
      } else await expect(page.locator('body')).toContainText('Freefall');
    }
    await page.locator('a[href="tasks.html"]').first().click();
    await expect(page.locator('tbody tr').first()).toBeAttached();
    // Every report page leads back to the home page in the same language.
    await page.locator('.shell-brand').click();
    await expect(page.locator('#blog .article-card').first()).toBeVisible();
    expect(new URL(page.url()).pathname).toBe(language==='zh'?'/zh':'/');
    await page.close();
  }
  expect(seen.size).toBe(articles);
  await expect(page.locator('.overview h1')).toHaveText('LiveStage');
  await expect(page.locator('.overview-hero')).not.toContainText('by Lexmount');
  await expect(page.locator('.overview-hero > div:first-child > p')).toHaveText(language === 'zh' ? '让电脑操作智能体在实时交互任务中同台竞技。' : 'A stage to compare computer-use agents on real-time interactive tasks.');
  await expect(page.locator('.overview-star')).toHaveAttribute('href', 'https://github.com/lexmount/livestage');
  for(const {id,metrics,decimals,expected} of cases){
    await page.goto('/?benchmark='+id);
    const exportLink=page.locator('.download-link');
    const {benchmarks}=await (await page.request.get(await exportLink.getAttribute('href'))).json();
    expect(benchmarks).toHaveLength(1);
    const [benchmark]=benchmarks;
    expect(benchmark.id).toBe(id);
    expect(benchmark.providers).toHaveLength(expected.length);
    const diagnostic=id==='full-duplex-audio';
    for(const [index,product] of ['skydive','freefall','glide'].slice(0,expected.length).entries()){
      const provider=benchmark.providers.find(item=>item.id===product);
      const row=page.locator(`tr[data-provider="${product}"]`);
      expect(provider.passed).toBe(diagnostic?null:expected[index][0][0]);
      for(const [column,metric] of metrics.entries()){
        const [count,total]=expected[index][column];
        const cell=row.locator(`td[data-column="metric:${metric}"]`);
        expect(provider.counts[metric]).toEqual({count,total});
        expect(provider.scores[metric]).toBeCloseTo(100*count/total,8);
        await expect(cell).toContainText((100*count/total).toFixed(decimals)+'%');
        await expect(cell).toHaveAttribute('title',new RegExp(`^${count} / ${total}(?: ·|$)`));
      }
    }
    if (id === 'full-duplex-audio') {
      expect(await page.locator('main').innerText()).not.toContain('Glide');
    }
    if(diagnostic)await expect(page.locator('#results .best-value, #results [data-column="passed"]')).toHaveCount(0);
    const selected=page.locator('.benchmark-navigation [aria-current="page"]');
    await expect(selected).toHaveText(await page.locator('.benchmark-heading h1').innerText());
    if (id === 'cekura' || id === 'full-duplex-audio') {
      const link = page.locator('.benchmark-links a[download][href="/recordings.csv"]');
      await expect(link).toBeVisible();
      const file = await page.request.get(await link.getAttribute('href'));
      expect(file.ok()).toBe(true);
      const [header,...rows] = (await file.text()).trim().split(/\r?\n/);
      expect(header).toContain('skydive_app_audio,freefall_audio_packets');
      expect(rows.filter(row => row.startsWith('Cekura public '))).toHaveLength(recordings.cekura);
      expect(rows.filter(row => row.startsWith('Full-Duplex-Bench,'))).toHaveLength(recordings.fullDuplex);
      expect(new Set(rows.map(row => row.split(',')[1])).size).toBe(recordings.cekura+recordings.fullDuplex);
    }
    for(const product of ['Skydive','Freefall'])await expect(page.locator('body')).toContainText(product);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  }
  expect(errors).toEqual([]);
});

test('Inspect a task, statistics, charts and exported results',async({page})=>{
  await page.goto('/');
  await page.locator('.score-row[data-benchmark=miniwob] [data-sample]').first().click();
  await expect(page.locator('dialog[open]')).toContainText('ascending-numbers');
  await page.keyboard.press('Escape');
  await page.locator('.score-row a[href*="benchmark=miniwob"]').click();
  await page.locator('.stats-open').first().click();
  await expect(page.locator('dialog[open] dd[data-count]')).toHaveText(String(counts[0][0][0][1]));
  await page.keyboard.press('Escape');
  await expect(page.locator('#charts')).toBeVisible();
  await page.locator('.method-open').first().click();
  const history=page.locator('dialog[open] .method-history > ul > li');
  await expect(history).toHaveCount(counts.length);
  for(const id of [...Object.keys(scores),'game-bench']){
    await expect(history.locator('a[href*="benchmark='+id+'&"]')).toHaveCount(1);
  }
  await page.keyboard.press('Escape');
  const bars=page.locator(".chart-switch button").last();
  await bars.click();
  await expect(bars).toHaveAttribute("aria-pressed","true");
  await page.locator('.benchmark-links a[href="#reports"]').click();
  await expect(page).toHaveURL(/#reports$/);
  await page.goBack();
  await expect(page).not.toHaveURL(/#reports$/);
  await expect(bars).toHaveAttribute("aria-pressed","true");
  const sort=page.locator('th[data-column="metric:typed"] button').first();
  await sort.click();
  await expect(page.locator('th[data-column="metric:typed"]').first()).toHaveAttribute('aria-sort',/ascending|descending/);
});

test('An update can be loaded with session storage disabled',async({page},info)=>{
  await page.addInitScript(()=>Object.defineProperty(window,'sessionStorage',{get(){throw new Error('blocked')}}));
  const releasePath='**/release.json?*';
  const current=await (await page.request.get('/release.json')).json();
  const next=current.release.startsWith('f')?'a'.repeat(64):'f'.repeat(64);
  await page.route(releasePath,route=>route.fulfill({json:{release:next}}));
  await page.goto('/');
  const button=page.getByRole('button',{name:info.project.metadata.language==='zh'?'刷新查看最新结果':'Refresh to see updated results'});
  await expect(button).toBeVisible();
  await page.unroute(releasePath);
  const [checked]=await Promise.all([
    page.waitForResponse(releasePath),page.waitForEvent('load'),button.click()
  ]);
  expect((await checked.json()).release).toBe(current.release);
  await expect(page.locator('.article-card').first()).toBeVisible();
  await expect(button).toBeHidden();
  await page.locator('.score-row a[href*="benchmark=miniwob"]').click();
  await expect(page.locator('body')).toContainText(scores.miniwob);
});

test('Back and Forward restore the selected benchmark and track',async({page},info)=>{
  await page.goto('/?benchmark=miniwob');
  await expect(page.locator('body')).toContainText(scores.miniwob);
  if(info.project.name.startsWith('phone')) await page.locator('.mobile-menu').click();
  const link=page.locator('.nav-track a[href*="track="]').last();
  const target=new URL(await link.getAttribute('href'),page.url());
  await link.click();
  const active=page.locator('.nav-track a[aria-current="page"]');
  await expect(active).toHaveAttribute('href',target.search);
  await page.goBack();
  await expect(page).toHaveURL(/benchmark=miniwob/);
  await expect(page.locator('body')).toContainText(scores.miniwob);
  await page.goForward();
  await expect(active).toHaveAttribute('href',target.search);
});

// Run against the receipt-bound release checkout, before and after Pages deployment.
if(process.env.VERIFY_YOURS || process.env.SITE_ORIGIN){
  test('Published reports open in their selected language',async({page},info)=>{
    test.setTimeout(150_000);
    const {language}=info.project.metadata;
    const studies=await (await page.request.get('/results/reports.json')).json();
    for(const {report} of studies){
      const url=metadata.reports[report.id].urls[language];
      if (url.startsWith('/studies/')) {
        const response = await page.goto(url);
        expect(response.ok()).toBeTruthy();
        await expect(page.locator('html')).toHaveAttribute('lang', language);
        for (const {name} of report.benchmarks[0].providers) await expect(page.locator('body')).toContainText(name);
        const evidence = await page.request.get(new URL('paired.json', page.url()).href);
        expect(evidence.ok()).toBeTruthy();
        expect(createHash('sha256').update(await evidence.body()).digest('hex')).toBe(report.source.sha256);
        continue;
      }
      expect(url).toMatch(/^https:\/\/yours\.lexmount\.cn\/artifact-site\/[sv]\//);
      const reportFrame=page.frameLocator('iframe.fs-frame');
      // An anonymous first visit can stall in Yours' optional sign-in navigation.
      // Reopen the same public link once in that session if the frame never loads.
      let signingIn=false;
      const observe=request=>{
        const target=new URL(request.url());
        if(request.isNavigationRequest() && target.origin===new URL(url).origin &&
           target.pathname==='/artifact-site/api/auth/login' && target.searchParams.get('silent')==='1') signingIn=true;
      };
      const openReport=async timeout=>{
        const response=await page.goto(url,{waitUntil:'domcontentloaded'});
        expect(response.ok()).toBeTruthy();
        // Chromium can paint a blank frame while the outer page is navigating.
        await reportFrame.locator('html[lang]:not([lang=""])').waitFor({state:'attached',timeout});
      };
      page.on('request',observe);
      try {
        await openReport(15000);
      } catch(error) {
        if(!signingIn || error.name!=='TimeoutError') throw error;
        await openReport(30000);
      } finally {
        page.off('request',observe);
      }
      await expect(reportFrame.locator('html')).toHaveAttribute('lang',language);
      for(const {name} of report.benchmarks[0].providers)await expect(reportFrame.locator('body')).toContainText(name);
    }
  });
}

test('Empty track and benchmark parameters return to the home view',async({page},info)=>{
  for(const query of ['?track=','?benchmark=']){
    await page.goto('/'+query);
    await expect(page.locator('.article-card').first()).toBeVisible();
    if(info.project.name.startsWith('phone')) await page.locator('.mobile-menu').click();
    await page.locator('.nav-track a[href*="track="]').last().click();
    await expect(page.locator('.nav-track a[aria-current="page"]')).toHaveCount(1);
    await page.goBack();
    await expect(page.locator('.article-card').first()).toBeVisible();
  }
});

test('Playback coverage and interruption latency stay separate',async({page})=>{
  await page.goto('/?benchmark=full-duplex-audio');
  const panel=page.locator('.timing');
  await panel.locator(':scope > summary').click();
  await expect(panel).toContainText('291/400 (72.8%)');
  await expect(panel).toContainText('328/400');
  await expect(panel).toContainText('0/400');
  await expect(panel.locator('table')).toHaveCount(0);
  const latency=page.locator('[data-column="metric:time-silence"]');
  await expect(page.locator('tr[data-provider="skydive"]').locator(latency)).toContainText(/not applicable|不适用/i);
  await expect(page.locator('tr[data-provider="freefall"]').locator(latency)).toContainText('0.62 sP95 1.22 s · n=291');
  await panel.locator('.speech-check summary').click();
  await expect(panel.locator('details[open]')).toContainText('lighthouse');
  await expect(panel).toContainText('250/400 (62.5%)');
});

test('Gemini voice runs show measured usage without OpenAI reference prices',async({page})=>{
  for(const id of ['full-duplex-bench','cekura','macosworld']){
    await page.goto('/?benchmark='+id);
    const panel=page.locator('.timing');
    await expect(panel.locator('p').first()).toBeHidden();
    await panel.locator(':scope > summary').click();
    await expect(panel.locator('p').first()).toBeVisible();
    await expect(panel).not.toContainText('$');
    if(id!=='macosworld') await expect(panel).toContainText(/tool calls|工具调用/);
  }
});

test('Overview compares matched outcomes and loads each example only on demand',async({page},info)=>{
  test.setTimeout(60000);
  const media=[];
  page.on('request',r=>{if(r.url().includes('.mp4')) media.push(r.url())});
  await page.goto('/');
  const chart=page.locator('.score-overview');
  await expect(chart.locator('.score-group')).toHaveCount(4);
  await expect(page.locator('.track-overview')).toHaveCount(0);
  await expect(chart.locator('th[scope=rowgroup] a')).toHaveCount(4);
  for (const row of await chart.locator('.score-row').all()) {
    const cells = row.locator('.score-line');
    const values = (await cells.allTextContents()).map(parseFloat);
    const colors = await cells.evaluateAll(items => items.map(cell => getComputedStyle(cell).backgroundColor));
    const scored = values.filter(value => !Number.isNaN(value));
    // The audio row is a check without a winner. Other rows compare the products that have a score.
    if (scored.length < 2 || (await row.getAttribute('data-benchmark')) === 'full-duplex-audio') {
      expect(new Set(colors).size).toBe(1);
    } else {
      const best = values.indexOf(Math.max(...scored));
      for (const [i,color] of colors.entries()) if (i !== best) expect(color).not.toBe(colors[best]);
      await expect(cells.nth(best).locator('b')).toHaveCSS('text-decoration-line', 'underline');
    }
  }
  await expect(chart.locator('table')).toHaveCount(1);
  await expect(chart.locator('thead th[data-product]')).toHaveText(['Skydive','Freefall','Glide','Lexmount CUA','openJiuwen']);
  await expect(chart.locator('tbody [scope=row]')).toHaveCount(8);
  for (const button of await chart.locator("[data-sample]").all()) {
    expect(await button.evaluate(el => el.getBoundingClientRect().left >= el.closest("td").getBoundingClientRect().left)).toBe(true);
  }
  // Task scores remain percentages. Only the audio row needs a voice detection count.
  for (const row of await chart.locator('.score-row:not([data-benchmark="full-duplex-audio"])').all()) {
    await expect(row).not.toContainText(/\d+\s*\/\s*\d+/);
  }
  const na = /No data|暂无数据/;
  await expect(chart.locator('[data-benchmark="miniwob"] .score-line')).toHaveText(['86.9%','61.5%','80.8%',na,na]);
  await expect(chart.locator('[data-benchmark="macosworld"] .score-line')).toHaveText(['74.7%','29.0%',na,na,na]);
  await expect(chart.locator('[data-benchmark="macarena"] .score-line')).toHaveText([na,na,na,'93.9%','85.7%']);
  await expect(chart.locator('[data-benchmark="osworld"] .score-line')).toHaveText(['10.7%','0.6%',na,na,na]);
  await expect(chart.locator('[data-benchmark="cekura"] .score-line')).toHaveText(['88.1%','42.9%','94.0%',na,na]);
  await expect(chart.locator('[data-benchmark="full-duplex-bench"] .score-line')).toHaveText(['95.4%','22.5%','84.7%',na,na]);
  const audio=chart.locator('[data-benchmark="full-duplex-audio"]');
  await expect(audio.locator('[data-product="skydive"] .score-track')).toHaveCount(0);
  await expect(audio.locator('[data-product="lex-freefall"]')).toContainText("72.8%");
  expect(media).toEqual([]);
  for(const {id} of cases){
    const card=chart.locator('[data-benchmark="'+id+'"]');
    const before = media.slice();
    await card.locator('[data-sample="example"]').click();
    const dialog=page.locator('dialog[open]');
    await expect(dialog.locator('.clip-id')).toBeVisible();
    await expect(card.locator('[data-sample]')).toHaveCount(1);
    const player=dialog.locator('video');
    await expect.poll(()=>player.evaluate(v=>v.currentTime),{timeout:12000}).toBeGreaterThan(0);
    expect(await player.evaluate(v=>v.videoWidth)).toBeGreaterThanOrEqual(1440);
    expect(await player.evaluate(v=>v.muted || v.volume===0)).toBe(false);
    await expect.poll(()=>player.evaluate(v=>v.webkitAudioDecodedByteCount)).toBeGreaterThan(0);
    const clip = await player.evaluate(v=>v.currentSrc);
    await player.evaluate(v=>{v.pause();v.currentTime=2;});
    await expect.poll(()=>player.evaluate(v=>!v.seeking && v.currentTime)).toBe(2);
    const start = await player.evaluate(v=>v.currentTime);
    for(const index of [1,2,0]){
      await dialog.locator('input[type=radio]').nth(index).check();
      expect(await player.evaluate(v=>v.currentSrc)).toBe(clip);
      expect(await player.evaluate(v=>v.currentTime)).toBe(start);
      const ratio = await player.evaluate(v=>v.clientWidth / v.clientHeight);
      expect(ratio).toBeCloseTo((index ? 450 : 900)/504,1);
    }
    expect(media).toHaveLength(before.length+1);
    expect(before).not.toContain(media.at(-1));
    expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBeTruthy();
    await page.keyboard.press('Escape');
    await expect(page.locator('video')).toHaveCount(0);
    // Probe through a media element so the page's connect-src policy
    // cannot make an unreleased object URL look inaccessible.
    await expect.poll(()=>page.evaluate(url=>new Promise(resolve=>{
      const probe=document.createElement('video');
      probe.onloadedmetadata=()=>resolve(true);
      probe.onerror=()=>resolve(false);
      probe.preload='metadata';
      probe.src=url;
    }),clip)).toBe(false);
  }
  expect(new Set(media).size).toBe(5);
  await page.goto('/?track=interruption');
  await expect(page.locator('.track-results')).toBeVisible();
  await expect(chart).toHaveCount(0);
  await expect(page.locator('#charts .chart-switch')).toHaveCount(1);
  await expect(page.locator('.track-results [data-sample]')).toHaveCount(3);
  await page.locator('.track-results [data-sample]').last().click();
  await expect(page.locator('dialog[open] .clip-id')).toHaveText('user_interruption/1');
  await page.keyboard.press('Escape');
  await page.locator('.track-results .overview-benchmark-link').first().click();
  await page.locator('.benchmark-links [data-sample="example"]').click();
  await expect(page.locator('dialog[open] video')).toBeVisible();
  await expect(page.locator('.clip-content h3')).toContainText(info.project.name.endsWith('zh')?'？':'?');
});

test('Home switches charts without changing scores, samples or missing data',async({page})=>{
  await page.goto('/');
  const overview=page.locator('.score-overview');
  const controls=overview.locator('.chart-switch button');
  await expect(overview.locator('.score-radar')).toBeVisible();
  const metrics=await overview.locator('.score-row p').allTextContents();
  const scores=await overview.locator('.score-line').allTextContents();
  await expect(overview.locator('.score-track')).toHaveCount(0);
  await controls.last().click();
  await expect(controls.last()).toHaveAttribute('aria-pressed','true');
  await expect(overview.locator('.score-radar')).toHaveCount(0);
  await expect(overview.locator('.score-track')).toHaveCount(18);
  const audio = overview.locator('[data-benchmark="full-duplex-audio"]');
  await expect(audio.locator('[data-leading], .score-track')).toHaveCount(0);
  const silent = audio.locator('[data-product="skydive"]');
  await expect(silent).toContainText(/Not applicable|N\/A|不适用/, {useInnerText:true});
  await expect(silent).toContainText(/voice|发声/i, {useInnerText:true});
  await expect(silent).toContainText('0/400');
  await expect(silent).not.toContainText('%');
  await expect(audio.locator('[data-product="lex-freefall"]')).toContainText('72.8%');
  await expect(overview.locator('.audio-context')).toContainText('Skydive');
  await expect(overview.locator('.audio-context')).toContainText('398');
  await expect(overview.locator('.audio-context')).toContainText('291');
  await expect(overview.locator('.speech-check').filter({hasText:'74, 108, 112, 109'}).or(overview.locator('.speech-check').filter({hasText:'74、108、112、109'}))).toHaveCount(1);
  const check = overview.locator('.speech-check').filter({hasText:'lighthouse'});
  await check.locator('summary').click();
  await expect(check.locator('p').first()).toBeVisible();
  await expect(check).toContainText('lighthouse');
  await expect(check).toContainText('1002633');
  await expect(check).toContainText('1002610');
  await expect(overview.locator('.score-na')).toHaveCount(21);
  await expect(overview.locator('[data-sample]')).toHaveCount(7);
  expect(await overview.locator('.score-line').allTextContents()).toEqual(scores);
  expect(await overview.locator('.score-row p').allTextContents()).toEqual(metrics);
  await controls.first().click();
  await expect(overview.locator('.score-radar')).toBeVisible();
  await expect(overview.locator('.score-track')).toHaveCount(0);
});

test('The player uses the clip URL supplied by the catalog',async({page})=>{
  await page.route('**/results/dashboard.json*',async route=>{
    const response=await route.fetch();
    const json=await response.json();
    for(const {sample} of json.catalog.benchmarks) if (sample) sample.url += '?edition=2';
    await route.fulfill({response,json});
  });
  await page.goto('/?track=browser');
  const clipRequest=page.waitForRequest(r=>r.url().endsWith('.mp4?edition=2'));
  await page.locator('.track-results [data-sample="example"]').first().click();
  await clipRequest;
  await expect(page.locator('dialog[open] video')).toBeVisible({timeout:15000});
});

test('Home radar follows introduction, compares shared scores and keeps one video label',async({page},info)=>{
  const zh = info.project.metadata.language === 'zh';
  await page.goto('/');
  const overview = page.locator('.score-overview');
  const radar = overview.locator('.score-radar');
  await expect(radar).toBeVisible();
  await expect(radar.locator('a')).toHaveCount(6);
  await expect(radar.locator('a[href*="full-duplex-audio"]')).toHaveCount(0);
  for (const product of ['skydive','lex-freefall']) {
    const points = radar.locator('[data-series="'+product+'"] circle');
    await expect(points).toHaveCount(6);
    for (const [i,id] of ['macosworld','osworld','game-bench','miniwob','cekura','full-duplex-bench'].entries()) {
      const rate = await overview.locator(`[data-benchmark="${id}"] [data-product="${product}"] b`).innerText();
      await expect(points.nth(i).locator('title')).toContainText(rate);
    }
  }
  await expect(page.locator('.overview-hero > div:first-child > p')).toHaveText(zh ? /同台竞技/ : /real-time interactive tasks/);
  const label = zh ? '视频示例' : 'Video example';
  await expect(overview.locator('[data-sample="example"]')).toHaveText(Array(7).fill(label));
  await radar.locator('a[href*="macosworld"]').click();
  await expect(page).toHaveURL(/benchmark=macosworld/);
  await expect(page.locator('.benchmark-links [data-sample="example"]')).toHaveText(label);
  await page.locator('.benchmark-links [data-sample="example"]').click();
  await expect(page.locator('.clip-note')).toContainText(zh ? '独立补录' : 'Recorded separately');
});

test('A failed clip can be retried in place',async({page})=>{
  await page.route('**/*.mp4',route=>route.fulfill({status:503}),{times:1});
  await page.goto('/');
  await page.locator('.score-row [data-sample="example"]').first().click();
  const dialog=page.locator('dialog[open]');
  await dialog.locator('[role="alert"] button').click();
  await expect(dialog.locator('video')).toBeVisible({timeout:15000});
  await expect(dialog.locator('[role="alert"]')).toHaveCount(0);
});

test('Home links directly to the comparison and all described tracks', async ({page}, info) => {
  await page.goto('/');
  if (info.project.name.startsWith('phone')) {
    await page.locator('.mobile-menu').click();
    await page.locator('.menu-close').click();
    await expect(page.locator('.mobile-menu')).toBeFocused();
  }
  await page.locator('.overview-primary').click();
  await expect(page.locator('#overview-title')).toBeInViewport();
  for (const id of ['browser', 'games', 'browser-tasks', 'interruption']) {
    await page.locator(`.score-group a[href="?track=${id}"]`).click();
    await expect(page.locator('.track-results')).toBeVisible();
    if (info.project.name.startsWith('phone')) await page.locator('.mobile-menu').click();
    await expect(page.locator('.topbar .benchmark-description')).toBeVisible();
    const hint = page.locator('.nav-track [aria-current="page"] .track-name > span');
    await expect(hint).toBeVisible();
    await expect(hint).toHaveText(/\S/);
    await page.goBack();
    await expect(page.locator('#overview-title')).toBeVisible();
  }
});

test('Pages focus on the benchmark and link to live evaluation instructions', async ({page}) => {
  for (const path of ['/', '/?track=games', '/?benchmark=game-bench', '/?benchmark=miniwob', '/versioning']) {
    await page.goto(path);
    await expect(page.locator('main h1, .benchmark-heading h1, .overview h1').first()).toBeVisible();
    if (path !== '/') await expect(page.locator('a[href*="browser.lexmount.com"], a[href*="github.com/lexmount/moli"], a[href*="webstone.lexmount.io"]')).toHaveCount(0);
    if (path === '/') {
      await expect(page.locator('.overview-about a b')).toHaveText([/Lexmount$/,'Lexmount Browser','Moli','Yours','Webstone']);
      await expect(page.locator('.overview-about a')).toHaveText([/Lexmount/, /cloud|云端/i, /browser|浏览器/, /share|分享/i, /browse the web|上网工具/]);
      await expect(page.locator('#run-evaluation a')).toHaveAttribute('href', /#prepare-a-new-live-run$/);
    }
    if (path.includes('benchmark=')) await expect(page.locator('.download-link')).toContainText('JSON');
  }
});

test('Shared pages point to the public website and the project citation', async ({page}, info) => {
  const zh = info.project.metadata.language === 'zh';
  for (const path of ['/archive', '/']) {
    await page.goto(path);
    // The Chinese home page is its own copy, so it names its own address.
    const url = 'https://livestage.lexmount.io' + (zh && path === '/' ? '/zh' : path);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', url);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', url);
  }
  if (info.project.name.startsWith('phone')) await page.locator('.mobile-menu').click();
  await page.locator('.sidebar-resources summary').click();
  const cite = page.getByRole('link', {name: zh ? /引用 LiveStage/ : /Cite LiveStage/});
  await expect(cite).toBeVisible();
  await expect(cite).toHaveAttribute('href', 'https://github.com/lexmount/livestage#cite-livestage');
});

test('Browser Tasks owns MiniWoB++ and Web Scraping is only a preview',async({page},info)=>{
  const zh = info.project.metadata.language === 'zh';
  await page.goto('/');
  await expect(page.locator('.overview-about a[href="https://webstone.lexmount.io/"]')).toHaveCount(1);
  const nav = page.locator('.grouped-navigation');
  if (info.project.name.startsWith('phone')) await page.locator('.mobile-menu').click();
  await expect(nav.locator('h2')).toHaveText(zh ? ['电脑操作','浏览器操作','语音交互'] : ['Computer Use','Browser Use','Voice Interaction']);
  await expect(nav.locator('a[href*="webstone.lexmount.io"]')).toHaveCount(0);
  await expect(nav.locator('a[href="?track=interruption"]')).toContainText(zh ? '打断处理' : 'Interruption Handling');
  const browser = nav.locator('.nav-group').nth(1);
  await expect(browser.locator('a')).toHaveCount(1);
  await expect(browser.locator('.nav-upcoming')).toContainText(zh ? '网页数据采集' : 'Web Scraping');
  await expect(browser.locator('.upcoming-badge')).toHaveText(zh ? '即将上线' : 'Coming soon');
  await expect(browser.locator('.nav-upcoming :is(a,button)')).toHaveCount(0);
  await browser.getByRole('link',{name:zh ? /浏览器任务/ : /Browser Tasks/}).click();
  await expect(page.locator('.benchmark-navigation button')).toHaveText([zh ? '总览' : 'Overview', 'MiniWoB++']);
  await expect(page.locator('.track-results .overview-benchmark-link')).toHaveAttribute('href', /^\?benchmark=miniwob(&|$)/);
  await page.locator('.track-results .overview-benchmark-link').click();
  await expect(page).toHaveURL(/benchmark=miniwob/);
  await expect(nav.locator('[aria-current="page"]')).toHaveAttribute('href','?track=browser-tasks');
  await page.goto('/?track=browser');
  await expect(page.locator('.track-results .overview-benchmark-link')).toHaveCount(3);
  await expect(page.locator('.track-results')).not.toContainText('MiniWoB++');
});

test('Game Bench follows the same overview, track, scores and export routes', async ({page}, info) => {
  const zh = info.project.metadata.language === 'zh';
  await page.goto('/');
  await expect(page.locator(".overview-stats dt").nth(2)).toHaveText(zh ? "方法" : "Methods");
  await expect(page.locator('.overview-stats dd')).toHaveText(['4', '8', '7', '1']);
  const game = page.locator('.score-row[data-benchmark="game-bench"]');
  await expect(game.locator('.score-line')).toHaveText(['72.0%','16.0%','28.0%',/No data|暂无数据/,/No data|暂无数据/]);
  await expect(game.locator('a')).toHaveAttribute('href','?benchmark=game-bench');
  if (info.project.name.startsWith('phone')) await page.locator('.mobile-menu').click();
  const group = page.getByRole('region', {name: zh ? '电脑操作' : 'Computer Use', exact: true});
  await expect(group.locator('.nav-track a')).toHaveCount(2);
  await expect(group.locator('a[href="?track=browser"]')).toBeVisible();
  const track = group.locator('a[href="?track=games"]');
  await expect(track).toContainText(zh ? '游戏操作' : 'Game Playing');
  await track.click();
  await expect(page.locator('.track-results')).toContainText('72.0%');
  await page.locator('.track-results .overview-benchmark-link').click();
  await expect(page.locator('.benchmark-heading h1')).toHaveText('Game Bench');
  await expect(page.locator('.benchmark-links a[href$="#run-game-bench"]')).toBeVisible();
  const row = page.locator('tr[data-provider="skydive"]');
  await expect(row.locator('[data-column="metric:overall"]')).toContainText('72.0%');
  await expect(row.locator('[data-column="metric:points"]')).toContainText('73.4');
  await expect(page.locator('#charts h2')).toHaveText(zh ? '成绩对比' : 'Results comparison');
  if (!info.project.name.startsWith('phone')) await expect(row.locator('[data-column="metric:points"]')).toBeInViewport();
  await expect(page.locator('.benchmark-links a[href*="ALJn_HAWlm4P"]')).toBeVisible();
  const url = await page.locator('.download-link').getAttribute('href');
  const {benchmarks} = await (await page.request.get(url)).json();
  expect(benchmarks[0].providers.map(p=>[p.id,p.passed,p.scores.points])).toEqual([['skydive',36,73.4],['freefall',8,22.3],['glide',14,37.2]]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});

test('Score explanations start closed and project links lead to public products only', async ({page}, info)=>{
  await page.goto('/');
  const notes=page.locator('.score-overview .speech-check');
  await expect(notes.first()).toBeVisible();
  await expect(notes.locator('summary').filter({hasText:'Glide'})).toHaveCount(0);
  await expect(page.locator('.score-overview details[open]')).toHaveCount(0);
  const disclosure=info.project.metadata.language==='zh'
    ? 'Lexmount 开发 Glide，也维护 LiveStage。'
    : 'Lexmount develops Glide and maintains LiveStage.';
  for (const name of ['MiniWoB','Cekura','Full-Duplex-Bench']) {
    const runs=notes.filter({has:page.locator('summary',{hasText:name})});
    await runs.locator('summary').click();
    await expect(runs.locator('p').filter({hasText:disclosure})).toBeVisible();
  }
  const audio=page.locator('.score-overview .audio-context');
  await expect(audio.locator('p').first()).toBeHidden();
  await audio.locator('summary').click();
  await expect(audio.locator('p').first()).toBeVisible();
  await audio.locator('summary').click();
  await expect(audio.locator('p').first()).toBeHidden();
  await page.goto('/?benchmark=miniwob');
  const row=page.locator('tr[data-provider="glide"]');
  await expect(row.locator('button.method-open')).toContainText('Glide');
  await expect(row.locator('a.provider-link')).toHaveCount(0);
  await expect(page.locator('tr[data-provider="freefall"] a.provider-link')).toHaveAttribute('href',/^https:\/\/github.com\/walidboulanouar\/freefall/);
  const report=await page.request.get('/studies/miniwob-standalone/'+info.project.metadata.language+'/index.html');
  expect(report.ok()).toBeTruthy();
  const html=await report.text();
  expect(html).toContain('Glide');
  expect(html).toContain(disclosure);
});

test('Guides include feedback and close on outside click and Escape', async ({page}, info)=>{
  await page.goto('/');
  const phone=info.project.name.startsWith('phone');
  if(phone) await page.locator('.mobile-menu').click();
  const sidebar=page.locator('.sidebar');
  const feedback=sidebar.getByRole('link',{name:/Feedback|问题与建议/});
  await expect(page.locator('.overview a[href$="/issues"]')).toHaveCount(0);
  const trigger=sidebar.getByText(info.project.metadata.language==='zh'?'指南与数据':'Guides & data',{exact:true});
  const panel=sidebar.locator('.sidebar-guides');
  await expect(feedback).toBeHidden();
  await trigger.click();
  await expect(panel).toBeVisible();
  await expect(panel.locator('a[href$="/versioning"]')).toHaveAttribute('href',info.project.metadata.language==='zh'?'/zh/versioning':'/versioning');
  await expect(panel.getByRole('link',{name:/Feedback|问题与建议/})).toBeVisible();
  await expect(feedback).toHaveAttribute('href','https://github.com/lexmount/livestage-site/issues');
  await sidebar.locator('.language-control button[aria-pressed=true]').click();
  await expect(panel).toBeHidden();
  await trigger.click();
  await panel.locator('a').first().focus();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(sidebar.locator('summary')).toBeFocused();
  await trigger.click();
  await (phone?page.locator('.sidebar-scrim'):page.locator('h1')).click({position:{x:phone?300:5,y:10}});
  await expect(panel).toBeHidden();
  if(phone) {
    await page.locator('.mobile-menu').click();
    await expect(panel).toBeHidden();
  }
});

test('Interruption results show only measured products and collapse scoring notes', async ({page})=>{
  await page.goto('/?track=interruption');
  const results=page.locator('main');
  await expect(results.locator('tr[data-provider="skydive"]')).toBeVisible();
  await expect(results.locator('tr[data-provider="glide"]')).toBeVisible();
  await page.goto('/?benchmark=full-duplex-audio');
  await expect(results.locator('tr[data-provider="skydive"]')).toBeVisible();
  expect(await results.innerText()).not.toContain('Glide');
  await page.goto('/?track=interruption');
  const note=results.locator('details.audio-context');
  await expect(note.locator('p')).toBeHidden();
  await note.locator('summary').click();
  await expect(note.locator('p')).toBeVisible();
});

test('OSWorld video plays from home, track and benchmark without changing the study',async({page},info)=>{
  test.setTimeout(60000);
  const zh=info.project.metadata.language==='zh';
  const name=zh ? /视频示例 · OSWorld/ : /Video example · OSWorld/;
  for(const path of ['/', '/?track=browser', '/?benchmark=osworld']){
    await page.goto(path);
    await page.getByRole('button',{name}).click();
    const dialog=page.locator('dialog[open]');
    await expect(dialog.locator('.clip-id')).toContainText('044');
    await expect(dialog.locator('.clip-note')).toContainText(zh?'无声':'silent');
    await expect(dialog.locator('.clip-note')).toContainText(zh?'不计入':'excluded');
    const video=dialog.locator('video');
    await expect.poll(()=>video.evaluate(v=>v.currentTime),{timeout:15000}).toBeGreaterThan(0);
    expect(await video.evaluate(v=>v.duration)).toBeCloseTo(38,1);
    await video.evaluate(v=>{v.pause();v.currentTime=20});
    await expect.poll(()=>video.evaluate(v=>!v.seeking && v.currentTime)).toBe(20);
    for(const view of [1,2,0]){
      await dialog.getByRole('radio').nth(view).check();
      expect(await video.evaluate(v=>v.currentTime)).toBe(20);
    }
    await expect(dialog.locator('.case-link')).toHaveAttribute('href', '/studies/osworld-v21/'+(zh?'zh':'en')+'/ubuntu-044.html');
    await page.keyboard.press('Escape');
  }
});

test('Game Bench video plays from home, track and benchmark without changing the study',async({page},info)=>{
  test.setTimeout(60000);
  const zh=info.project.metadata.language==='zh';
  const name=zh ? /视频示例 · Game Bench/ : /Video example · Game Bench/;
  for(const path of ['/', '/?track=games', '/?benchmark=game-bench']){
    await page.goto(path);
    await page.getByRole('button',{name}).click();
    const dialog=page.locator('dialog[open]');
    await expect(dialog.locator('.clip-id')).toContainText('Slalom');
    await expect(dialog.locator('.clip-note')).toContainText(zh?'不计入榜单':'excluded from the leaderboard');
    await expect(dialog.locator('.clip-note')).not.toContainText('108');
    const video=dialog.locator('video');
    await expect.poll(()=>video.evaluate(v=>v.currentTime),{timeout:15000}).toBeGreaterThan(0);
    expect(await video.evaluate(v=>v.duration)).toBeCloseTo(26,1);
    await video.evaluate(v=>{v.pause();v.currentTime=20});
    await expect.poll(()=>video.evaluate(v=>!v.seeking && v.currentTime)).toBe(20);
    for(const view of [1,2,0]){
      await dialog.getByRole('radio').nth(view).check();
      expect(await video.evaluate(v=>v.currentTime)).toBe(20);
    }
    await page.keyboard.press('Escape');
  }
  await expect(page.locator('tr[data-provider="skydive"] [data-column="metric:overall"]')).toContainText('72.0%');
});

test('OSWorld shows mean scores including partial credit and links to the runner', async ({page}) => {
  await page.goto('/?benchmark=osworld');
  await expect(page.locator('.benchmark-heading h1')).toHaveText('OSWorld v2.1');
  await expect(page.locator('.benchmark-links a[href$="/docs/osworld.md"]')).toBeVisible();
  await expect(page.locator('#results')).toContainText('10.7%');
  await expect(page.locator('#results')).toContainText('0.6%');
  await expect(page.locator('#results')).toContainText('3.7%');
  await expect(page.locator('#results tr[data-provider="skydive"]')).toContainText('605.5 s');
  await expect(page.locator('#results tr[data-provider="freefall"]')).toContainText('4.64 sP95 7.63 s · n=104');
  await expect(page.locator('#charts .radar-axis')).toHaveCount(3);
  await expect(page.locator('.timing table')).toHaveCount(0);
  await page.goto('/');
  await page.locator('.show-times input').check();
  const row=page.locator('[data-benchmark="osworld"]');
  await expect(row).toContainText('12.3 s');
  await row.locator('[data-sample]').click();
  await page.locator('dialog .case-link').click();
  await expect(page.locator('body')).toContainText('044');
});

test('Open a page in the language named by the link', async ({page}, info)=>{
  // The saved choice is the project language. The link asks for the other one.
  const linked = info.project.metadata.language === 'en' ? 'zh' : 'en';
  const saved = () => page.evaluate(()=>localStorage.getItem('livestage-language'));

  await page.goto(`/?lang=${linked}`);
  await expect(page.locator('html')).toHaveAttribute('lang',linked);
  await expect(page.locator('.language-control button[aria-pressed="true"]')).toHaveAttribute('lang',linked);
  expect(new URL(page.url()).search).toBe('');
  expect(await saved()).toBe(linked);

  await page.goto(`/?benchmark=macosworld&lang=${linked}`);
  await expect(page.locator('html')).toHaveAttribute('lang',linked);
  await expect(page.locator('main')).toContainText('162 / 217');
  await expect(page).toHaveURL(/benchmark=macosworld/);
  expect(new URL(page.url()).searchParams.has('lang')).toBe(false);

  await page.goto(`/versioning?lang=${linked}`);
  await expect(page.locator('html')).toHaveAttribute('lang',linked);

  await page.goto('/?lang=fr');
  await expect(page.locator('html')).toHaveAttribute('lang',info.project.metadata.language);
});

test('Chinese pages arrive in Chinese and never show English first', async ({browser,baseURL}, info)=>{
  test.skip(info.project.metadata.language !== 'zh');
  // With scripts off, only the built HTML is visible.
  const plain = await browser.newContext({baseURL,javaScriptEnabled:false});
  const still = await plain.newPage();
  await still.goto('/zh');
  await expect(still.locator('html')).toHaveAttribute('lang','zh');
  await expect(still.locator('#overview-title')).toHaveText('评测总览');
  await still.goto('/zh/versioning');
  await expect(still.locator('h1')).toHaveText('结果版本规范');
  await plain.close();

  // Hold back the app bundle, as on a slow connection. The right language must already be there.
  for (const [saved,path,target] of [[null,'/?lang=zh','/zh'],['zh','/','/zh'],['zh','/?track=browser','/zh'],['zh','/versioning','/zh/versioning'],[null,'/zh','/zh']]) {
    const context = await browser.newContext({baseURL});
    await context.route(/^https:\/\/(?:cloud|gateway)\.umami\.is\//,route=>route.abort());
    if (saved) await context.addInitScript(value=>localStorage.setItem('livestage-language',value),saved);
    const page = await context.newPage();
    await page.route('**/_next/static/**/*.js',()=>{});
    await page.goto(path,{waitUntil:'commit'});
    await expect(page.locator('html')).toHaveAttribute('lang','zh');
    await expect(page.locator('body')).toContainText(/[一-龥]/,{useInnerText:true});
    await expect(page.locator('body')).not.toContainText(/Benchmark overview|Result versioning/,{useInnerText:true});
    expect(new URL(page.url()).pathname).toBe(target);
    await context.close();
  }
});

test('Language controls wait for the page scripts before accepting input', async ({page})=>{
  let resume;
  const loading=new Promise(resolve=>{resume=resolve});
  const scripts='**/_next/static/**/*.js*';
  await page.route(scripts,async route=>{await loading;await route.continue()});
  try {
    await page.goto('/',{waitUntil:'commit'});
    await expect(page.locator('.language-control button[aria-pressed=false]')).toBeDisabled();
  } finally {
    resume();
  }
  await expect(page.locator('.language-control button[aria-pressed=false]')).toBeEnabled();
});

test('The address follows the language and survives reload and Back', async ({browser,baseURL},info)=>{
  const context = await browser.newContext({baseURL});
  await context.route(/^https:\/\/(?:cloud|gateway)\.umami\.is\//,route=>route.abort());
  const page = await context.newPage();
  const path = () => new URL(page.url()).pathname;
  await page.goto('/zh?lang=en');
  await expect(page.locator('html')).toHaveAttribute('lang','en');
  await expect.poll(()=>new URL(page.url()).pathname+new URL(page.url()).search).toBe('/');
  await page.goto('/zh?benchmark=macosworld');
  await expect(page.locator('main')).toContainText('162 / 217');
  expect(path()).toBe('/zh');
  await page.locator('.brand').first().evaluate(link=>link.click());
  await expect(page.locator('#overview-title')).toHaveText('评测总览');
  expect(path()).toBe('/zh');
  if(info.project.name.startsWith('phone')) await page.locator('.mobile-menu').click();
  await page.locator('.language-control button[lang=en]').click();
  await expect(page.locator('#overview-title')).toHaveText('Benchmark overview');
  await expect.poll(path).toBe('/');
  await page.reload();
  await expect(page.locator('#overview-title')).toHaveText('Benchmark overview');
  await page.goBack();
  await expect(page.locator('main')).toContainText('162 / 217');
  await context.close();
});

test('Track scores link to session and interruption times with their definitions', async ({page}, info) => {
  const zh = info.project.metadata.language === 'zh';
  for (const [track, benchmark, clock, label] of [
    ['browser-tasks','miniwob','typed',zh ? '文字指令会话时长' : 'Text session duration'],
    ['interruption','cekura','switch',zh ? '动作切换耗时' : 'Time to switch actions'],
  ]) {
    await page.goto('/?track='+track);
    const table = page.locator('#results tbody');
    await expect(table).toContainText('Freefall');
    await expect(table).not.toContainText(/Lex-Freefall|P50|\d+\.\d+ s\b/);
    await table.locator('a[href*="benchmark='+benchmark+'"]').first().click();
    await expect(page.locator('#results th[data-column="metric:time-'+clock+'"]')).toContainText(label);
    await expect(page.locator('#results tbody')).toContainText('P95');
    await page.locator('#results + details.timing > summary').click();
    await expect(page.locator('#results + details.timing')).toContainText(clock === 'typed'
      ? (zh ? '计时起点不同' : 'two clocks') : (zh ? '首次点击红色按钮' : 'first click on the red button'));
  }
});

test('Only comparable timing columns assign ranks after sorting', async ({page}) => {
  for (const [benchmark, clocks] of [['osworld',['session','first']],['miniwob',['typed','audio']]]) {
    await page.goto('/?benchmark='+benchmark);
    for (const clock of clocks) {
      const header = page.locator(`#results th[data-column="metric:time-${clock}"]`);
      await header.getByRole('button').first().click();
      await expect(header).toHaveAttribute('aria-sort','ascending');
      const ranks = page.locator('#results tbody .rank-cell');
      if (clock==='first') await expect(ranks).toHaveText(['1','2']);
      else await expect(ranks).toHaveCount(0);
    }
  }
});

test('OSWorld retains the previous evidence and ranks only the revised cohort', async ({request}, info) => {
  const language = info.project.metadata.language;
  const index = await (await request.get('/results/reports.json')).json();
  const current = index.filter(item => item.report.id === 'osworld-v21');
  expect(current).toHaveLength(1);
  const previous = await (await request.get('/results/osworld/osworld-v1.0.0-report.json')).json();
  const read = async (path, report) => {
    const response = await request.get(path);
    expect(response.ok()).toBeTruthy();
    const bytes = await response.body();
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(report.source.sha256);
    return JSON.parse(bytes).rows;
  };
  const before = await read('/results/osworld/osworld-v1.0.0-paired.json', previous);
  const after = await read(`/studies/osworld-v21/${language}/paired.json`, current[0].report);
  expect(after).toHaveLength(108);
  expect(after.map(({id,skydive}) => ({id,skydive}))).toEqual(before.map(({id,skydive}) => ({id,skydive})));
  const changed = after.filter(row => row.freefall.input_mode);
  expect(changed).toHaveLength(52);
  expect(after.filter(row => !row.freefall.input_mode)).toEqual(before.filter(row => !changed.some(r => r.id === row.id)));
  expect(changed.reduce((n,row) => n + row.freefall.guest_confirmations, 0)).toBe(806);
});

test('Run settings follow the result and language', async ({page}, info) => {
  const zh = info.project.metadata.language === 'zh';
  for (const [bench, upstream, used] of [
    ['osworld', 'Claude Haiku 5.5', '16384'],
    ['cekura', 'Gemini Live 1', 'Gemini 4 Live'],
  ]) {
    await page.goto('/');
    await page.locator('.score-row a[href*="benchmark='+bench+'"]').click();
    await page.getByRole('button',{name:/^Freefall ·/}).first().click();
    const settings = page.locator('dialog[open] .run-settings');
    const reportId = bench === 'osworld' ? 'osworld-v21' : 'cekura-action';
    await expect(settings.locator('summary')).toContainText(metadata.reports[reportId].version);
    await settings.locator('summary').click();
    await expect(settings).toContainText('0.3.1');
    await expect(settings).toContainText('Lexmount');
    await expect(settings).not.toContainText('0.4.0');
    await expect(settings).toContainText(zh ? '上游默认值' : 'Upstream default');
    await expect(settings).toContainText(upstream);
    await expect(settings.locator('strong').filter({hasText:used})).toBeVisible();
    await expect(settings.locator('a')).toHaveAttribute('href', /88520b21.*config\.py$/);
    expect(await settings.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBeTruthy();
    await page.keyboard.press('Escape');
  }
});

test('MacArena compares four harnesses across five native macOS categories and links to the runner', async ({page}) => {
  await page.goto('/?benchmark=macarena');
  await expect(page.locator('.benchmark-heading h1')).toHaveText('MacArena');
  await expect(page.locator('.benchmark-links a[href$="/scripts/macarena/README.md"]')).toBeVisible();
  for (const [id, score, passed] of [
    ['lexmount-cua', '93.9%', '46 / 49'],
    ['openjiuwen', '85.7%', '42 / 49'],
    ['deepseek-harness', '67.3%', '33 / 49'],
    ['nvidia-noca', '2.0%', '1 / 49'],
  ]) {
    const row = page.locator(`#results tr[data-provider="${id}"]`);
    await expect(row.locator('[data-column="metric:overall"]')).toContainText(score);
    await expect(row.locator('[data-column="metric:overall"]')).toHaveAttribute('title', new RegExp(`^${passed.replace('/', '\\/')}`));
  }
  await expect(page.locator('tr[data-provider="lexmount-cua"] a.provider-link')).toHaveCount(0);
  await expect(page.locator('tr[data-provider="openjiuwen"] a.provider-link')).toHaveAttribute('href', 'https://github.com/openJiuwen-ai/computer-use');
  const notes = page.locator('#results + details.timing');
  await expect(notes).toBeVisible();
  await expect(page.locator('.timing + #charts')).toBeVisible();
  await expect(notes.locator('li')).toHaveCount(4);
  await expect(notes.locator('li').first()).toBeHidden();
  await notes.locator('summary').first().click();
  await expect(notes.getByRole('listitem').filter({hasText:'Lexmount CUA'})).toContainText('$2.56');
  await expect(notes.getByRole('listitem').filter({hasText:'NVIDIA NOCA'})).toContainText('$2.15');
  await expect(page.locator('.timing')).not.toContainText('Ubuntu');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
});

test('Choose up to five table methods, then plot a subset without inventing missing scores', async ({page},info)=>{
  await page.goto('/');
  await expect(page.locator('.overview-star')).toHaveText(info.project.metadata.language==='zh'?'在 GitHub 上加星':'Star on GitHub');
  const chart = page.locator('.overview-chart');
  const header = page.locator('.score-table thead [data-product]');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  const series = page.locator('.series-picker');
  await expect(series.getByRole('checkbox')).toHaveCount(5);
  await expect(series.locator('input:checked')).toHaveCount(2);
  await series.getByLabel('Glide').check();
  await expect(chart.locator('[data-series="glide"] circle')).toHaveCount(4);
  for (const name of ['Lexmount CUA','openJiuwen']) await series.getByLabel(name).check();
  await expect(chart.locator('[data-series]')).toHaveCount(5);
  await expect(chart.locator('[data-series="lexmount-cua"] circle')).toHaveCount(1);
  await expect(chart.locator('[data-series="openjiuwen"] polygon, [data-series="openjiuwen"] line')).toHaveCount(0);
  await expect(chart.locator('[data-series="skydive"] line')).toHaveCount(5);
  const picker = page.locator('.column-picker');
  await picker.locator('summary').click();
  await expect(picker.getByRole('checkbox')).toHaveCount(7);
  await expect(picker.getByLabel('NVIDIA NOCA')).toBeDisabled();
  await picker.getByLabel('Skydive').uncheck();
  await expect(series.getByLabel('Skydive')).toHaveCount(0);
  await picker.getByLabel('NVIDIA NOCA').check();
  await expect(picker.getByLabel('deepseek-harness')).toBeDisabled();
  await expect(header).toHaveCount(5);
  await expect(series.getByLabel('NVIDIA NOCA')).not.toBeChecked();
  await series.getByLabel('NVIDIA NOCA').check();
  await expect(chart.locator('[data-series="nvidia-noca"] title')).toContainText('2.0%');
  await picker.locator('summary').click();
  if (info.project.name.startsWith('phone')) {
    const scroll = page.locator('.score-scroll');
    await scroll.scrollIntoViewIfNeeded();
    await scroll.evaluate(el => { el.scrollLeft = el.scrollWidth; });
    expect(await scroll.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
    await expect(page.locator('.score-row').first().locator('th')).toBeInViewport();
  }
  await expect(page.locator('.score-row[data-benchmark="macarena"] [data-product="nvidia-noca"]')).toHaveText('2.0%');
  await expect(chart.locator('[data-series="skydive"]')).toHaveCount(0);
  await page.locator('.chart-switch button').last().click();
  await expect(header).toHaveCount(5);
  await expect(page.locator('.score-table [data-product="skydive"]')).toHaveCount(0);
  await page.locator('.chart-switch button').first().click();
  await expect(chart.locator('[data-series="glide"] circle')).toHaveCount(4);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.locator('.comparison-reset').click();
  await expect(series.locator('input:checked')).toHaveCount(2);
  await expect(chart.locator('[data-series="skydive"] circle')).toHaveCount(6);
  await page.locator('.score-row[data-benchmark="full-duplex-audio"] .info-trigger').click();
  await expect(page.getByRole('tooltip')).toContainText(/all clips|全部|所有/);
});

test('Scoring help survives the scroll that revealed its button and closes when it moves', async ({page})=>{
  await page.goto('/');
  await expect(page.locator('.score-row [data-sample]').first()).toBeEnabled();
  const trigger = page.locator('[data-benchmark="full-duplex-audio"] .info-trigger');
  await trigger.evaluate(button => {
    button.scrollIntoView({behavior:'instant',block:'center'});
    button.click();
  });
  // Let the browser deliver the pending scroll before checking visibility.
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await expect(page.getByRole('tooltip')).toBeVisible();
  await page.evaluate(()=>window.scrollBy({top:-80,behavior:'instant'}));
  await expect(page.getByRole('tooltip')).toHaveCount(0);
});

test("Each benchmark explains the task beside the case count", async ({page}, info) => {
  await page.goto("/");
  const zh = info.project.metadata.language === "zh";
  const rows = page.locator(".score-row th p");
  await expect(rows.first()).toBeVisible();
  for (const row of await rows.all()) {
    await expect(row).toHaveText(zh ? /[一-鿿].+ · \d+ 个用例/ : /[a-z].+ · \d+ cases/);
  }
  await expect(page.locator('[data-benchmark="miniwob"].score-row th p')).toHaveText(
    zh ? "网页表单与点击 · 260 个用例" : "Web forms and clicks · 260 cases"
  );
});


test('company introduction sits above four responsive product links', async ({page},info)=>{
  const language=info.project.metadata.language;
  await page.goto(language==='zh'?'/zh':'/');
  await expect(page.locator("html")).toHaveAttribute("lang",language);
  const items=page.locator('.overview-about a');
  const brand=page.locator('.overview-about h2 a');
  await expect(brand).toHaveCount(1);
  const intro=page.locator('.overview-about p');
  await expect(intro).toHaveText(language==='zh'?/基础设施.*智能体.*浏览器.*更快.*更准.*Token.*更少/:/Agent infrastructure.*agents.*browsers.*faster.*accurately.*fewer tokens/);
  await expect(brand.locator('img')).toHaveCount(0);
  await expect(items).toHaveCount(5);
  await expect(page.locator('.overview-about nav a b')).toHaveText(['Lexmount Browser','Moli','Yours','Webstone']);
  await expect(page.locator('.overview-about nav a img')).toHaveCount(4);
  await expect.poll(()=>items.locator('img').evaluateAll(images=>images.every(img=>img.naturalWidth>0))).toBe(true);
  await expect(brand).toHaveAttribute('href','https://lexmount.com/');
  await expect(items.filter({hasText:'Yours'})).toHaveAttribute('href','https://yours.lexmount.com/artifact-site');
  for(const width of [320,390,640,768,1024,1280,1536,1680,1920]){
    await page.setViewportSize({width,height:920});
    await expect(brand.locator('b')).toHaveText(language==='zh'?'关于 Lexmount':'About Lexmount');
    const sizes=await items.locator('img').evaluateAll(images=>images.flatMap(img=>[img.offsetWidth,img.offsetHeight]));
    expect(new Set(sizes).size,'matching square logos at '+width).toBe(1);
    const products=await page.locator('.overview-about nav a').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().top));
    const title=await brand.boundingBox();
    const copy=await intro.boundingBox();
    expect(copy.y).toBeGreaterThanOrEqual(title.y+title.height);
    if(width>=1280)expect(copy.height).toBeLessThanOrEqual(await intro.evaluate(el=>parseFloat(getComputedStyle(el).lineHeight)+1));
    expect(Math.min(...products)).toBeGreaterThan(copy.y+copy.height);
    const rows=new Set(products).size;
    if(width>=1536)expect(rows).toBe(1);
    else if(width<=768)expect(rows).toBe(4);
    else expect(rows).toBe(2);
    const text=await items.allInnerTexts();
    expect(text[1]).toMatch(/cloud|云端/i);
    expect(text[3]).toMatch(/share|分享/i);
    expect(text[2]).toMatch(/(speed|fast).*(precision|precise).*(memory|RAM)|快.*准.*(内存)/i);
    const slogan=language==='zh' ? '为你的智能体找到合适的上网工具。' : 'Find the right tools for your agent to browse the web.';
    await expect(items.filter({hasText:'Webstone'}).locator('span:visible')).toHaveText(slogan);
    const broken=await page.locator(".overview-about nav a").evaluateAll(nodes=>nodes.filter(node=>{
      const range=document.createRange();
      const copy=[...node.querySelectorAll('span')].find(el=>el.getClientRects().length);
      if(!copy)return true;
      range.setStartBefore(node.querySelector('b'));
      range.setEndAfter(copy);
      const rect=range.getBoundingClientRect();
      const bounds=node.closest('nav').getBoundingClientRect();
      return copy.getBoundingClientRect().top < node.querySelector('b').getBoundingClientRect().bottom ||
        node.scrollWidth>node.clientWidth+1 || node.scrollHeight>node.clientHeight+1 ||
        rect.right>bounds.right+1 || rect.right>innerWidth || rect.width===0;
    }).map(node=>node.textContent));
    expect(broken,'viewport '+width).toEqual([]);
  }
});

test('filter benchmark rows and radar axes together without losing method choices',async({page})=>{
  await page.goto('/');
  const picker=page.locator('.benchmark-picker');
  const rows=page.locator('.score-row');
  const series=page.locator('.series-picker');
  await series.getByLabel('Glide').check();
  const original=await rows.evaluateAll(items=>items.map(row=>row.dataset.benchmark));
  await picker.locator('summary').click();
  await expect(picker.locator('input:checked')).toHaveCount(Math.min(10,await picker.locator('input').count()));
  await picker.locator('input[value="game-bench"]').uncheck();
  await expect(rows.locator('a[href*="game-bench"]')).toHaveCount(0);
  await expect(page.locator('.score-group')).toHaveCount(3);
  await expect(page.locator('.score-radar a[href*="game-bench"]')).toHaveCount(0);
  await expect(series.getByLabel('Glide')).toBeChecked();
  for(const id of original.filter(id=>id!=='game-bench' && id!=='miniwob')){
    await picker.locator('input[value="'+id+'"]').uncheck();
  }
  await expect(picker.locator('input[value="miniwob"]')).toBeDisabled();
  await expect(rows).toHaveCount(1);
  await expect(page.locator('.audio-context')).toHaveCount(0);
  await expect(page.locator('.score-overview .chart-switch button').last()).toHaveAttribute('aria-pressed','true');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.locator('.comparison-reset').click();
  await expect(rows).toHaveCount(original.length);
  await expect(page.locator('.score-radar a[href*="game-bench"]')).toHaveCount(1);
  await expect(series.locator('input:checked')).toHaveCount(2);
});

test('Blog filters reset on track change and reports follow the exact result',async({page})=>{
  await page.goto('/');
  await expect(page.locator('#reports')).toHaveCount(0);
  const filters=page.locator('.publication-filters');
  await filters.locator('[data-track="browser"]').click();
  await filters.locator('[data-benchmark="macarena"]').click();
  await expect(page.locator('#blog article')).toHaveCount(0);
  await filters.locator('[data-track="interruption"]').click();
  await expect(page.locator('#blog article')).toHaveCount(1);
  await filters.locator('[data-benchmark="cekura"]').press('Enter');
  await expect(filters.locator('[data-benchmark="cekura"]')).toBeFocused();
  await expect(page.locator('#blog article')).toHaveCount(1);
  await page.goto('/?benchmark=game-bench');
  await expect(page.locator('#blog')).toHaveCount(0);
  const comparison='https://yours.lexmount.cn/artifact-site/s/yIKQMdPi634m';
  const evidence='https://yours.lexmount.com/artifact-site/s/ALJn_HAWlm4P';
  const shelf=page.locator('#reports');
  const links=[];
  do {
    const cards=shelf.locator('article');
    await expect(cards.first()).toBeVisible();
    const tops=await cards.evaluateAll(nodes=>nodes.map(n=>n.offsetTop));
    expect(new Set(tops).size).toBe(1);
    links.push(...await cards.locator('h3 a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))));
    const next=shelf.locator('nav button').last();
    if(!await next.count()||await next.isDisabled())break;
    await next.click();
  }while(links.length<10);
  expect(links.filter(h=>h===comparison)).toHaveLength(1);
  expect(links.filter(h=>h===evidence)).toHaveLength(1);
  expect(links.some(h=>h.includes('/studies/game-bench/'))).toBe(true);
  for(const id of ['skydive','freefall','glide']){
    await page.locator('tr[data-provider="'+id+'"] .method-open').click();
    const dialog=page.locator('dialog[open]');
    await expect(dialog.locator('.method-reports a[href="'+comparison+'"]')).toHaveCount(id==='glide'?0:1);
    await expect(dialog.locator('.method-reports a[href="'+evidence+'"]')).toHaveCount(id==='freefall'?0:1);
    await expect(dialog.locator('.method-reports a[href*="/studies/game-bench/"]')).toHaveCount(1);
    await page.keyboard.press('Escape');
  }
});

test('a different edition of the same result cannot inherit the current report or sources',async({page})=>{
  await page.route('**/results/dashboard.json*',async route=>{
    const response=await route.fetch();
    const data=await response.json();
    const previous=structuredClone(data.files.find(f=>f.report.id==='game-bench'));
    previous.report.version='v1.0.0';
    previous.file='game-bench/game-bench-v1.0.0-report.json';
    data.files.push(previous);
    await route.fulfill({response,json:data});
  });
  await page.goto('/?benchmark=game-bench&version=v1.0.0');
  await expect(page.locator('#result-version')).toHaveValue('v1.0.0');
  await expect(page.locator('.detailed-results,.evaluation-source-label')).toHaveCount(0);
  await expect(page.locator('#reports')).toHaveCount(0);
  await page.locator('tr[data-provider="skydive"] .method-open').click();
  await expect(page.locator('dialog[open] .method-reports')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.locator('#result-version').selectOption('v1.2.0');
  await expect(page.locator('#reports article').first()).toBeVisible();
});

test('New comparison limits and typed results stay separate from historical scores', async ({page}, info)=>{
  test.setTimeout(45000);
  const zh=info.project.metadata.language==='zh';
  for(const [id,expected] of Object.entries({
    miniwob:'65',osworld:'30',macarena:'30','game-bench':'600',
    cekura:'10','full-duplex-bench':'6','full-duplex-audio':'250'
  })){
    await page.goto('/?benchmark='+id);
    const limits=page.locator('.comparison-limits');
    await expect(limits).toHaveText(new RegExp(expected));
    if(['osworld','miniwob','game-bench'].includes(id)){
      const evidence=limits.locator('a[download]');
      await expect(evidence).toContainText('1.0.0');
      const response=await page.request.get(await evidence.getAttribute('href'));
      expect((await response.json()).version).toBe('1.0.0');
    }
    if(id==='osworld'){
      await expect(limits.locator('summary')).toContainText('8.65/100');
      await expect(limits.locator('summary')).toContainText('5/108');
      await limits.locator('summary').click();
      await expect(limits).toContainText('17.55');
      await expect(limits).toContainText('7.53');
      await expect(limits).toContainText('6.17');
      await expect(limits.locator('li')).toHaveCount(108);
      await expect(limits.locator('li').nth(43)).toContainText('044 · 40.00/100 · 1800 s');
    }
    if(id==='game-bench'){
      await expect(limits).toContainText('15.7/100');
      await expect(limits).toContainText('6/50');
      await limits.locator('summary').click();
      await expect(limits.locator('li')).toHaveCount(50);
      await expect(limits.locator('li').last()).toContainText('100-Piece Jigsaw');
    }
    if(id==='miniwob'){
      await expect(limits).toContainText(zh?'仅文本':'Typed only');
      await expect(limits).toContainText('109/130');
      await expect(limits).toContainText('83.85%');
    }else await expect(limits).not.toContainText('109/130');
  }
  await page.goto('/?benchmark=macosworld');
  await expect(page.locator('.comparison-limits')).toHaveCount(0);
});
