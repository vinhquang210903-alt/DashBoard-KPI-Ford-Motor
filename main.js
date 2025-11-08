/* ===== DỮ LIỆU MẪU ===== */
const SAMPLE = [
  ["Forecast Accuracy","%",82,85,"up","PLAN"],
  ["Inventory Days of Supply","ngày",38,30,"down","PLAN"],
  ["Planning Cycle Time","ngày",6,7,"down","PLAN"],
  ["Manufacturing Cycle Time","ngày",4,3,"down","MAKE"],
  ["Overall Equipment Effectiveness","%",78,85,"up","MAKE"],
  ["First Pass Yield","%",97,98,"up","MAKE"],
  ["Supplier On-Time Delivery","%",93,95,"up","SOURCE"],
  ["Supplier Defect Rate","%",1.4,1,"down","SOURCE"],
  ["Supplier Lead Time","ngày",9,10,"down","SOURCE"],
  ["OTIF","%",96,95,"up","DELIVER"],
  ["Perfect Order Rate","%",89,90,"up","DELIVER"],
  ["Transportation Cost per Unit","% doanh thu",2.4,2,"down","DELIVER"],
  ["Return Rate","%",1.8,2,"down","RETURN"],
  ["Reverse Logistics Cycle Time","ngày",6,5,"down","RETURN"],
  ["Recycle/Reuse Rate","%",76,80,"up","RETURN"],
];

let rows = SAMPLE.map(r => ({
  name:r[0], unit:r[1], current:+r[2], target:+r[3], direction:r[4], scor:r[5]
}));

/* ===== TÔ MÀU ===== */
function css(v){ return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }
const COL_OK   = css('--ok');
const COL_WARN = css('--warn');
const COL_BAD  = css('--bad');
const COL_TGT  = css('--target');
const tolWarnHigh = 0.90;  // up
const tolWarnLow  = 1.10;  // down

function statusColor(curr, tgt, dir){
  dir = (dir||'').toLowerCase();
  if (dir === 'up'){
    if (curr >= tgt) return COL_OK;
    if (curr >= tolWarnHigh*tgt) return COL_WARN;
    return COL_BAD;
  } else {
    if (curr <= tgt) return COL_OK;
    if (curr <= tolWarnLow*tgt) return COL_WARN;
    return COL_BAD;
  }
}

/* ===== BẢNG NHẬP ===== */
const tbody = document.querySelector('#dataTable tbody');
function renderTable(){
  tbody.innerHTML = rows.map((r,i)=>`
    <tr>
      <td>${r.name}</td>
      <td>${r.unit}</td>
      <td><input type="number" step="0.1" value="${r.current.toFixed(1)}" data-i="${i}" data-k="current"></td>
      <td><input type="number" step="0.1" value="${r.target.toFixed(1)}" data-i="${i}" data-k="target"></td>
      <td>
        <select data-i="${i}" data-k="direction">
          <option value="up" ${r.direction==='up'?'selected':''}>up</option>
          <option value="down" ${r.direction==='down'?'selected':''}>down</option>
        </select>
      </td>
      <td>
        <select data-i="${i}" data-k="scor">
          ${["PLAN","MAKE","SOURCE","DELIVER","RETURN"].map(x=>`<option value="${x}" ${r.scor===x?'selected':''}>${x}</option>`).join("")}
        </select>
      </td>
    </tr>
  `).join('');
}
renderTable();

tbody.addEventListener('input', e=>{
  const i = e.target.dataset.i, k = e.target.dataset.k;
  if (i === undefined || !k) return;
  if (k === 'current' || k === 'target'){
    rows[i][k] = parseFloat(e.target.value) || 0;
  } else {
    rows[i][k] = e.target.value;
  }
  updateAllCharts();
});

/* ===== PLUGIN: Vạch target NGẮN ngay giữa mỗi cột ===== */
const shortTargetPlugin = {
  id: 'shortTargetPlugin',
  afterDatasetsDraw(chart){
    const targets = chart.$targets || [];
    const {ctx, scales:{y}} = chart;
    const meta = chart.getDatasetMeta(0);
    if (!meta || !meta.data) return;

    ctx.save();
    ctx.setLineDash([6,4]);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = COL_TGT;

    meta.data.forEach((bar, i) => {
      const t = targets[i];
      if (t === undefined || t === null) return;

      // lấy tọa độ cuối cùng của cột đang vẽ
      const props = bar.getProps(['x','width'], false);  
      const cx = props.x;
      const w  = props.width ?? 10;

      const yPix = y.getPixelForValue(t);
      const seg = w * 0.72; // chiều dài đoạn vạch (72% bề rộng cột)

      ctx.beginPath();
      ctx.moveTo(cx - seg/2, yPix);
      ctx.lineTo(cx + seg/2, yPix);
      ctx.stroke();
    });

    ctx.restore();
  }
};
Chart.register(shortTargetPlugin);

/* ===== CHART.JS ===== */
const ctxPct = document.getElementById('chartPct');
const ctxDay = document.getElementById('chartDay');
const ctxRev = document.getElementById('chartRev');
let chartPct, chartDay, chartRev;

function buildChart(canvas, labels, values, colors, unitLabel, yMin, yMax, targets){
  const chart = new Chart(canvas,{
    type:'bar',
    data:{
      labels,
      datasets:[{
        data:values,
        backgroundColor:colors,
        borderWidth:0,
        barPercentage:0.65,
        categoryPercentage:0.9
      }]
    },
    options:{
      responsive:true,
      maintainAspectRatio:false,
      animation:false,
      plugins:{ legend:{display:false} },
      scales:{
        x:{ ticks:{ maxRotation:28, minRotation:28 }, grid:{ color: css('--grid') } },
        y:{
          beginAtZero:true, min:yMin ?? 0, max:yMax ?? undefined,
          ticks:{ callback:v=>Number(v).toFixed(1) },  /* 0.0 */
          grid:{ color: css('--grid') },
          title:{ display:true, text:unitLabel }
        }
      }
    }
  });
  chart.$targets = targets;  // cho plugin
  return chart;
}

function groupByUnit(unit){
  return rows.filter(r => r.unit.toLowerCase() === unit.toLowerCase());
}

function updateAllCharts(){
  // %
  {
    const arr = groupByUnit('%');
    const labels = arr.map(r=>r.name);
    const values = arr.map(r=>r.current);
    const colors = arr.map(r=>statusColor(r.current, r.target, r.direction));
    const targets= arr.map(r=>r.target);
    if (chartPct) chartPct.destroy();
    chartPct = buildChart(ctxPct, labels, values, colors, '%', 0, 100, targets);
  }
  // ngày
  {
    const arr = groupByUnit('ngày');
    const labels = arr.map(r=>r.name);
    const values = arr.map(r=>r.current);
    const colors = arr.map(r=>statusColor(r.current, r.target, r.direction));
    const targets= arr.map(r=>r.target);
    const ymax = Math.ceil(1.2 * Math.max(1, ...values, ...targets));
    if (chartDay) chartDay.destroy();
    chartDay = buildChart(ctxDay, labels, values, colors, 'ngày', 0, ymax, targets);
  }
  // % doanh thu
  {
    const arr = groupByUnit('% doanh thu');
    const labels = arr.map(r=>r.name);
    const values = arr.map(r=>r.current);
    const colors = arr.map(r=>statusColor(r.current, r.target, r.direction));
    const targets= arr.map(r=>r.target);
    const ymax = Math.ceil(1.2 * Math.max(5, ...values, ...targets));
    if (chartRev) chartRev.destroy();
    chartRev = buildChart(ctxRev, labels, values, colors, '% doanh thu', 0, ymax, targets);
  }

  // đảm bảo kích thước sau khi CSS áp vào
  setTimeout(()=>{ chartPct?.resize(); chartDay?.resize(); chartRev?.resize(); },0);
}
updateAllCharts();

/* ===== NÚT RESET ===== */
document.getElementById('btnReset').addEventListener('click', ()=>{
  rows = SAMPLE.map(r => ({
    name:r[0], unit:r[1], current:+r[2], target:+r[3], direction:r[4], scor:r[5]
  }));
  renderTable();
  updateAllCharts();
});

/* ===== NÚT TẢI ẢNH PNG CHO MỖI ĐỒ THỊ ===== */
const charts = { pct:()=>chartPct, day:()=>chartDay, rev:()=>chartRev };
document.querySelectorAll('.dl-btn').forEach(btn=>{
  btn.addEventListener('click', ()=>{
    const key = btn.dataset.chart;
    const chart = charts[key]();
    if (!chart) return;
    const url = chart.canvas.toDataURL('image/png', 1.0);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${key}_chart.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  });
});
