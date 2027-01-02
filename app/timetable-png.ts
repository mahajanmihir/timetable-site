import type {Session} from './now-next';

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const colors: Record<string, [string, string]> = {
  UCB009: ['#fae5ed', '#862c50'], UEN008: ['#d9f3ec', '#10584e'],
  UES013: ['#fcecd9', '#894414'], UES103: ['#eee7fb', '#513583'],
  UMA022: ['#e0ecfd', '#204c78'], UMA023: ['#e0ecfd', '#204c78'],
  UPH013: ['#d9f3ec', '#10584e'], UHU003: ['#fae5ed', '#862c50'],
  UES102: ['#fcecd9', '#894414'], UES101: ['#eee7fb', '#513583'],
  UAI201: ['#e9ecd6', '#475628'], UES012: ['#dceff4', '#225566'],
};

function minutes(time: string) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function timeLabel(value: number) {
  return [Math.floor(value / 60), value % 60].map(n => String(n).padStart(2, '0')).join(':');
}

export async function downloadTimetable(batch: string, sessions: Session[]) {
  const canvas = document.createElement('canvas');
  canvas.width = 4000;
  canvas.height = 2364;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.scale(2, 2);
  ctx.textBaseline = 'middle';
  function label(text: string, x: number, y: number, size: number, weight: number, color: string, align: CanvasTextAlign = 'center', maxWidth?: number) {
    ctx!.font = weight + ' ' + size + 'px Arial, sans-serif';
    ctx!.fillStyle = color;
    ctx!.textAlign = align;
    ctx!.fillText(text, x, y, maxWidth);
  }

  const left = 44, top = 112, bodyTop = 170, timeWidth = 174, colWidth = 347.6, rowHeight = 88;
  const right = 1956, bottom = bodyTop + 11 * rowHeight;
  ctx.fillStyle = '#f8fcfc';
  ctx.fillRect(0, 0, 2000, 1182);
  label(batch, left, 59, 48, 700, '#365fa9', 'left');
  const divider = left + ctx.measureText(batch).width + 36;
  ctx.fillStyle = '#ccd2d7';
  ctx.fillRect(divider, 36, 2, 40);
  label('Weekly timetable', divider + 30, 59, 46, 700, '#17283e', 'left');
  label('January – May 2027', right, 59, 24, 600, '#46586b', 'right');
  ctx.fillStyle = '#192d45';
  ctx.beginPath();
  ctx.roundRect(left, top, right - left, bodyTop - top, [12, 12, 0, 0]);
  ctx.fill();
  label('Time (24h)', left + timeWidth / 2, 142, 20, 700, '#fff');
  weekdays.forEach((day, i) => label(day, left + timeWidth + (i + .5) * colWidth, 142, 23, 700, '#fff'));
  ctx.fillStyle = '#fff';
  ctx.fillRect(left, bodyTop, right - left, bottom - bodyTop);
  ctx.fillStyle = '#eff3f7';
  ctx.fillRect(left, bodyTop, timeWidth, bottom - bodyTop);
  ctx.beginPath();
  for (let i = 0; i <= 5; i++) {
    const x = left + timeWidth + i * colWidth;
    ctx.moveTo(x, bodyTop);
    ctx.lineTo(x, bottom);
  }
  for (let i = 1; i <= 11; i++) {
    const y = bodyTop + i * rowHeight;
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    const end = 480 + i * 50;
    label(timeLabel(end - 50) + ' – ' + timeLabel(end), left + timeWidth / 2, y - rowHeight / 2, 20, 600, '#394a60');
  }
  ctx.strokeStyle = '#d9dfe5';
  ctx.stroke();

  for (const s of sessions) {
    const x = left + timeWidth + weekdays.indexOf(s.day) * colWidth;
    const y = bodyTop + (minutes(s.start) - 480) / 50 * rowHeight;
    const height = (minutes(s.end) - minutes(s.start)) / 50 * rowHeight;
    const [bg, ink] = colors[s.code] ?? ['#e8edf1', '#37495a'];
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(x + 4, y + 4, colWidth - 8, height - 8, 8);
    ctx.fill();
    ctx.font = '700 21px Arial, sans-serif';
    const lines: string[] = [];
    for (const word of s.subject.split(/\s+/)) {
      const last = lines.length - 1;
      if (last >= 0 && ctx.measureText(lines[last] + ' ' + word).width <= colWidth - 48) lines[last] += ' ' + word;
      else lines.push(word);
    }
    const multi = height > rowHeight;
    const cx = x + colWidth / 2;
    let baseline = y + height / 2 - ((lines.length - 1) * 22 + 24 + (multi ? 26 : 0)) / 2;
    for (const line of lines) {
      label(line, cx, baseline, 21, 700, ink);
      baseline += 22;
    }
    label([s.code, s.type === 'Practical' ? 'Lab' : s.type, s.room || 'Room unconfirmed'].join('  ·  '), cx, baseline + 2, 17, 400, ink, 'center', colWidth - 20);
    if (multi) label(s.start + '–' + s.end, cx, baseline + 28, 18, 700, ink);
  }

  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(result => result ? resolve(result) : reject(new Error('PNG unavailable')), 'image/png'));
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = batch + '-weekly-timetable.png';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
