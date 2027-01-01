import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
import timetable from '../data/timetable.json';

test('public holiday replaces the schedule and next class',async({page})=>{
  await page.goto('/?now=2027-01-26T08:40');
  await page.locator('.batch-chip').click();
  await page.locator('.quick-batch').filter({hasText:'1B17'}).click();
  await expect(page.getByText('Today is a holiday — Republic Day')).toBeVisible();
  await expect(page.getByRole('region',{name:'Now and next'})).toHaveCount(0);
  await expect(page.locator('article')).toHaveCount(0);
  await page.getByText('Next holiday in').click();
  await expect(page.getByText(/Birthday of Sri Guru Ravidas Ji/)).toContainText('25 days away');
  await page.goto('/?now=2027-01-25T11:00');
  await expect(page.getByText('Tomorrow is a holiday — Republic Day')).toBeVisible();
  await page.goto('/?now=2027-01-22T23:00');
  await expect(page.getByRole('region',{name:'Now and next'})).toContainText('Up next');
});

test('private tracker at phone width: weighted marks, undo, holiday extras and targets',async({page})=>{
  // Render the production tracker with isolated persistence callbacks. RLS is tested in PostgreSQL.
  const group=timetable.batches.find(b=>b.tutorialGroup==='1B17');
  const bundle=await build({stdin:{
    contents:`import {createRoot} from 'react-dom/client';import Tracker from './app/attendance/tracker';
    createRoot(document.querySelector('main')).render(<Tracker batches={${JSON.stringify([group])}} initial={[]} initialTarget={75} today="2027-01-27"/>);`,
    resolveDir:process.cwd(),loader:'tsx'
  },bundle:true,write:false,jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},plugins:[{
    name:'isolated-persistence',setup(builder){
      builder.onResolve({filter:/^\.\/actions$/},()=>({path:'actions',namespace:'test'}));
      builder.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export async function saveRecord(){} export async function removeRecord(){} export async function saveTarget(){}'}));
    }
  }]});
  await page.route('**/__attendance_fixture',route=>route.fulfill({
    contentType:'text/html',
    body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><main class="frame sheet attendance"></main>'
  }));
  await page.goto('/__attendance_fixture');
  page.on('pageerror',error=>console.error('Attendance fixture:',error.message));
  await page.clock.install({time:new Date('2027-01-27T08:00:00Z')});
  const css=(await readFile('app/globals.css','utf8')).replace('@import "tailwindcss";','*{box-sizing:border-box}');
  await page.addStyleTag({content:css});
  await page.evaluate(()=>localStorage.setItem('daybook.batch','1B17'));
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  await expect(page.getByRole('heading',{name:'Attendance'})).toBeVisible();
  await page.getByLabel('Date').fill('2027-01-04');
  const chemistry=page.locator('.mark-row').filter({hasText:'UCB009'}).first();
  await expect(chemistry).toContainText('1 pt');
  for(const status of ['Present','Absent','Proxy','Cancel']){
    await chemistry.getByRole('button',{name:status,exact:true}).click();
    await expect(chemistry.getByRole('button',{name:status,exact:true})).toHaveAttribute('aria-pressed','true');
  }
  await page.getByRole('button',{name:'Undo',exact:true}).click();
  await expect(chemistry.getByRole('button',{name:'Proxy',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.getByLabel('Date').fill('2027-01-26');
  await expect(page.locator('.mark-row')).toHaveCount(0);
  await page.getByRole('button',{name:'+ Extra class'}).click();
  await page.getByRole('combobox',{name:'Subject',exact:true}).selectOption('UCB009');
  await page.getByLabel('Class type').selectOption('Tutorial');
  await expect(page.locator('.sheet-head')).toContainText('0.5 pts');
  await page.getByRole('combobox',{name:'Attendance',exact:true}).selectOption('Absent');
  await page.getByRole('button',{name:'Save class'}).click();
  await page.getByRole('button',{name:'Edit',exact:true}).click();
  await page.getByLabel('Start time (IST)').fill('14:00');
  await page.getByRole('button',{name:'Save class'}).click();
  await expect(page.locator('.mark-row')).toContainText('14:00');
  await page.getByRole('button',{name:'Remove',exact:true}).click();
  await expect(page.locator('.mark-row')).toHaveCount(0);
  await page.getByRole('button',{name:'Undo',exact:true}).click();
  await expect(page.locator('.mark-row')).toHaveCount(1);
  await expect(page.getByText('Subject breakdown')).toBeVisible();
  const stats=page.locator('.stat-row').filter({hasText:'Chemistry'});
  // 1 Lecture Proxy (1 pt) + 1 Tutorial Absent (0.5 pt) = 1 / 1.5 = 66.7%.
  await expect(stats).toContainText('67%');
  await expect(stats).toContainText('Attend 0.5 more pts for 75%');
  await page.getByLabel('Target (%)').fill('80');
  await page.getByLabel('Target (%)').blur();
  await expect(stats).toContainText('Attend 1 more pt for 80%');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
