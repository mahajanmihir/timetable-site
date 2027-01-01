import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
import timetable from '../data/timetable.json';

test('public holiday replaces the schedule and next class',async({page})=>{
  await page.goto('/?now=2027-01-26T08:40');
  await page.getByLabel('Your batch').fill('1B17');
  await page.getByLabel('Your batch').press('Enter');
  await expect(page.getByText('Today is a holiday — Republic Day')).toBeVisible();
  await expect(page.getByRole('region',{name:'Now and next'})).toHaveCount(0);
  await expect(page.locator('article')).toHaveCount(0);
  await page.getByText('Upcoming holidays and breaks').click();
  await expect(page.getByText(/Birthday of Sri Guru Ravidas Ji/)).toContainText('25 days away');
  await page.goto('/?now=2027-01-25T11:00');
  await expect(page.getByText('Tomorrow is a holiday — Republic Day')).toBeVisible();
  await page.goto('/?now=2027-01-22T23:00');
  await expect(page.getByRole('region',{name:'Now and next'})).toContainText('Wednesday');
});

test('private tracker at phone width: marks, undo, holiday extras and targets',async({page})=>{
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
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  await page.getByLabel('Your batch').fill('1B17');
  await page.getByRole('button',{name:'Show classes'}).click();
  await page.getByLabel('Class date').fill('2027-01-04');
  const chemistry=page.locator('.att-row').filter({hasText:'Chemistry'}).first();
  for(const status of ['Present','Absent','Proxy','Cancelled']){
    await chemistry.getByRole('button',{name:status,exact:true}).click();
    await expect(chemistry.getByRole('button',{name:status,exact:true})).toHaveAttribute('aria-pressed','true');
  }
  await page.getByRole('button',{name:'Undo',exact:true}).click();
  await expect(chemistry.getByRole('button',{name:'Proxy',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.getByLabel('Class date').fill('2027-01-26');
  await expect(page.locator('.att-row')).toHaveCount(0);
  await page.getByRole('button',{name:'+ Add Extra Class'}).click();
  await page.getByRole('combobox',{name:'Subject',exact:true}).selectOption('UCB009');
  await page.getByLabel('Class type').selectOption('Tutorial');
  await page.getByRole('combobox',{name:'Attendance',exact:true}).selectOption('Absent');
  await page.getByRole('button',{name:'Save extra class'}).click();
  await page.getByRole('button',{name:'Edit',exact:true}).click();
  await page.getByLabel('Start time (IST)').fill('14:00');
  await page.getByRole('button',{name:'Save extra class'}).click();
  await expect(page.locator('.att-row')).toContainText('14:00');
  await page.getByRole('button',{name:'Remove',exact:true}).click();
  await expect(page.locator('.att-row')).toHaveCount(0);
  await page.getByRole('button',{name:'Undo',exact:true}).click();
  await expect(page.locator('.att-row')).toHaveCount(1);
  await page.getByRole('button',{name:'Subjects',exact:true}).click();
  const stats=page.locator('.att-row').filter({hasText:'Chemistry'});
  await expect(stats).toContainText('50.0%');
  await expect(stats).toContainText('Attend 2 consecutive classes');
  await page.getByLabel('Attendance target (%)').fill('80');
  await page.getByRole('button',{name:'Save target'}).click();
  await expect(stats).toContainText('Attend 3 consecutive classes');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
