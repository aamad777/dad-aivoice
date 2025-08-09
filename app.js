/* ========= Shortcuts ========= */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

/* ========= State ========= */
const state = { name: "", age: null, activity: null };

/* ========= Chat bubbles ========= */
function addBubble(text, who = "bot") {
  const el = document.createElement("div");
  el.className = `bubble ${who}`;
  el.textContent = text;
  $("#chatLog").appendChild(el);
  $("#chatLog").scrollTop = $("#chatLog").scrollHeight;
}

/* ========= TTS ========= */
let speakingEnabled = true;
let voices = [];
function populateVoices() {
  voices = speechSynthesis.getVoices();
  const select = $("#voiceSelect");
  if (!select) return;
  select.innerHTML = "";
  voices.forEach((v, i) => {
    const opt = document.createElement("option");
    opt.value = i;
    opt.textContent = `${v.name} (${v.lang})`;
    select.appendChild(opt);
  });
  const idx = voices.findIndex(v => /English|en-/i.test(v.lang));
  if (idx >= 0) select.value = idx;
}
function speak(text) {
  if (!speakingEnabled || !("speechSynthesis" in window)) return;
  const utter = new SpeechSynthesisUtterance(text);
  const idx = parseInt($("#voiceSelect")?.value || "0", 10);
  if (voices[idx]) utter.voice = voices[idx];
  utter.pitch = 1.1; utter.rate = 0.95;
  speechSynthesis.cancel(); speechSynthesis.speak(utter);
}

/* ========= Call our serverless API (/api/ask) ========= */
async function askAI(message) {
  const body = { message, name: state?.name || "", age: state?.age || "5-8" };
  const resp = await fetch("/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!resp.ok) throw new Error("server error");
  const data = await resp.json();
  return data.text || "I’m not sure—try again?";
}

/* ========= Local fallback bot ========= */
const jokes = [
  "Why did the teddy bear say no to dessert? Because it was stuffed!",
  "What do you call cheese that isn’t yours? Nacho cheese!",
  "Why did the math book look sad? It had too many problems!"
];
const rnd = (n) => Math.floor(Math.random() * n);
const pick = (arr) => arr[rnd(arr.length)];
let pendingQuiz = null;
function mathQuiz(ageBand = "5-8") {
  let a,b,op;
  if (ageBand === "2-4"){ a=rnd(5)+1; b=rnd(5)+1; op="+"; }
  else { a=rnd(10)+1; b=rnd(10)+1; op=Math.random()>0.5?"+":"-"; }
  const answer = op==="+"? a+b : a-b;
  return { question:`Okay! What is ${a} ${op} ${b}?`, check:(x)=>Number(x)===answer, answer };
}
function handleChildQuery(msgRaw) {
  const msg = (msgRaw||"").toLowerCase().trim();
  const name = state.name ? `, ${state.name}` : "";
  if (!msg) return "I didn’t hear anything. Try again?";
  if (pendingQuiz){
    const guess = msg.match(/-?\d+/)?.[0];
    if (guess!==undefined && pendingQuiz.check(guess)){ pendingQuiz=null; return `Yay${name}! ${guess} is correct! 🎉 Want another question or a joke?`; }
    else if (guess!==undefined){ const correct=pendingQuiz.answer; pendingQuiz=null; return `Nice try${name}! The right answer was ${correct}. Want a different question or a joke?`; }
  }
  if (/(hello|hi|hey|good\s*morning|good\s*afternoon)/.test(msg)) {
    return pick([`Hi${name}! 👋 Ready to play, draw, or take a silly photo?`,`Hey${name}! I can tell jokes, do math, or talk about animals!`,`Hello${name}! What shall we do next?`]);
  }
  if (/name/.test(msg)) return `I’m the Kids AI Helper! And you are ${state.name || "my friend"} 🤝`;
  if (/joke|make me laugh/.test(msg)) return pick(jokes);
  if (/math|quiz|question/.test(msg)) { pendingQuiz = mathQuiz(state.age || "5-8"); return pendingQuiz.question; }
  if (/animal|animals|favorite animal/.test(msg)) return pick(["I love penguins—they wear tiny tuxedos!","Giraffes are amazing—super long necks!","Kittens are so cute and playful! 🐱"]);
  if (/color|favourite colour|favorite color/.test(msg)) return pick(["Rainbow! 🌈","Blue like the sky!","Yellow—like sunshine!"]);
  if (/help|what can you do|menu/.test(msg)) return "Try: 'tell me a joke', 'math quiz', or use the camera and drawing pad!";
  return `That’s cool${name}! You said: “${msgRaw}”. Want a joke or a math quiz?`;
}

/* ========= Speech Recognition ========= */
let recognition = null;
let recognizing = false;
function setupRecognition() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return null;
  const r = new SR();
  r.lang = "en-US"; r.continuous = false; r.interimResults = false;
  r.onstart = () => { recognizing=true; $("#micBtn").textContent="🛑 Stop"; };
  r.onend   = () => { recognizing=false; $("#micBtn").textContent="🎙️ Hold to Talk"; };
  r.onerror = () => { recognizing=false; };
  r.onresult = async (e) => {
    const text = Array.from(e.results).map(res => res[0].transcript).join(" ").trim();
    if (!text) return;
    addBubble(text, "user");
    try { const ai = await askAI(text); addBubble(ai, "bot"); speak(ai); }
    catch { const fb = handleChildQuery(text); addBubble(fb, "bot"); speak(fb); }
  };
  return r;
}

/* ========= Camera ========= */
let mediaStream = null;
const video = $("#video");
const photoCanvas = $("#photoCanvas");
const pctx = photoCanvas?.getContext("2d");
async function startCamera() {
  try { mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false }); video.srcObject = mediaStream; }
  catch { alert("Could not access camera. Allow permission and use Chrome/Edge on https site."); }
}
function snapPhoto() {
  const w = photoCanvas.width, h = photoCanvas.height;
  const vw = video.videoWidth || 640, vh = video.videoHeight || 480;
  const scale = Math.min(w / vw, h / vh); const nw = vw * scale, nh = vh * scale;
  const dx = (w - nw) / 2, dy = (h - nh) / 2;
  pctx.clearRect(0, 0, w, h); pctx.drawImage(video, dx, dy, nw, nh);
  applyFilter($("#filterSelect").value);
}
function applyFilter(type) {
  const { width: w, height: h } = photoCanvas;
  const img = pctx.getImageData(0, 0, w, h); const d = img.data;
  if (type === "grayscale"){ for (let i=0;i<d.length;i+=4){ const a=(d[i]+d[i+1]+d[i+2])/3; d[i]=d[i+1]=d[i+2]=a; } }
  else if (type === "invert"){ for (let i=0;i<d.length;i+=4){ d[i]=255-d[i]; d[i+1]=255-d[i+1]; d[i+2]=255-d[i+2]; } }
  else if (type === "rainbow"){ for (let y=0;y<h;y++){ for (let x=0;x<w;x++){ const i=(y*w+x)*4; const t=y/h; d[i]=d[i]*(1-t)+255*t; d[i+1]=d[i+1]*(1-Math.abs(0.5-t))*2; d[i+2]=d[i+2]*(1-(1-t)); } } }
  else if (type === "comic"){ for (let i=0;i<d.length;i+=4){ d[i]=Math.floor(d[i]/64)*64; d[i+1]=Math.floor(d[i+1]/64)*64; d[i+2]=Math.floor(d[i+2]/64)*64; } }
  pctx.putImageData(img, 0, 0);
}
function downloadCanvas(canvas, filename) { const a=document.createElement("a"); a.href=canvas.toDataURL("image/png"); a.download=filename; a.click(); }

/* ========= Drawing ========= */
const drawCanvas = $("#drawCanvas");
const dctx = drawCanvas?.getContext("2d", { willReadFrequently: true });
let drawing=false; let brushColor="#1982c4"; let brushSize=10;
function setColor(c){ brushColor=c; $$(".swatch").forEach(s => s.setAttribute("aria-checked", String(s.dataset.color===c))); }
function startDraw(x,y){ drawing=true; dctx.lineCap="round"; dctx.lineJoin="round"; dctx.strokeStyle=brushColor; dctx.lineWidth=brushSize; dctx.beginPath(); dctx.moveTo(x,y); }
function moveDraw(x,y){ if(!drawing) return; dctx.lineTo(x,y); dctx.stroke(); }
function endDraw(){ drawing=false; dctx.closePath(); }
function canvasPos(evt, canvas){ const rect=canvas.getBoundingClientRect(); const x=(evt.touches?evt.touches[0].clientX:evt.clientX)-rect.left; const y=(evt.touches?evt.touches[0].clientY:evt.clientY)-rect.top; return { x: x*(canvas.width/rect.width), y: y*(canvas.height/rect.height) }; }
function addSticker(emoji){ dctx.font="48px serif"; dctx.fillText(emoji, Math.random()*(drawCanvas.width-60)+20, Math.random()*(drawCanvas.height-60)+60); }

/* ========= App Routing ========= */
function showApp(activity) {
  $("#appRoot").classList.remove("hidden");
  $$(".app-section").forEach(sec => sec.classList.toggle("hidden", sec.dataset.app !== activity));
  const nice = state.name ? `Hi, ${state.name}!` : "Hi there!";
  const ageMsg = state.age ? ` I’ll use settings for ages ${state.age}.` : "";
  $("#welcomeBanner").textContent = `${nice} You chose ${activity.toUpperCase()}. ${ageMsg}`;
  if (activity === "talk") {
    const hello = `Hello${state.name ? ", " + state.name : ""}! Ask me anything, or say "math quiz".`;
    addBubble(hello, "bot"); speak(hello);
  }
}

/* ========= UI Wiring ========= */
window.addEventListener("DOMContentLoaded", () => {
  if ("speechSynthesis" in window) { populateVoices(); speechSynthesis.onvoiceschanged = populateVoices; }
  $("#muteBtn").addEventListener("click", () => {
    speakingEnabled = !speakingEnabled;
    $("#muteBtn").setAttribute("aria-pressed", speakingEnabled ? "false" : "true");
    $("#muteBtn").textContent = speakingEnabled ? "🔊 Voice On" : "🔇 Voice Off";
  });
  $("#toStep2").addEventListener("click", () => {
    const name = $("#kidName").value.trim(); if (!name) { $("#kidName").focus(); return; }
    state.name = name; goToStep(2);
  });
  $$("[data-back]").forEach(btn => btn.addEventListener("click", () => stepBack()));
  $$(".age-card").forEach(card => card.addEventListener("click", () => { state.age = card.dataset.age; goToStep(3); }));
  $$(".activity-card").forEach(card => card.addEventListener("click", () => {
    state.activity = card.dataset.activity; $("#onboarding").classList.add("hidden"); showApp(state.activity); if (state.activity === "photo") startCamera();
  }));
  $("#changeChoice").addEventListener("click", () => { $("#appRoot").classList.add("hidden"); $("#onboarding").classList.remove("hidden"); goToStep(3); });
  // Typed path
  $("#typeBtn").addEventListener("click", () => { $("#typeBox").classList.toggle("hidden"); $("#textInput").focus(); });
  $("#sendBtn").addEventListener("click", async () => {
    const text = $("#textInput").value.trim(); if (!text) return;
    $("#textInput").value = ""; addBubble(text, "user");
    try { const ai = await askAI(text); addBubble(ai, "bot"); speak(ai); }
    catch { const fb = handleChildQuery(text); addBubble(fb, "bot"); speak(fb); }
  });
  // Speech recognition
  const rec = setupRecognition(); recognition = rec;
  if (!rec) { $("#micBtn").disabled = true; $("#micBtn").textContent = "🎙️ Not supported in this browser"; }
  else {
    $("#micBtn").addEventListener("mousedown", () => !recognizing && recognition.start());
    $("#micBtn").addEventListener("mouseup",   () => recognizing && recognition.stop());
    $("#micBtn").addEventListener("touchstart", (e) => { e.preventDefault(); !recognizing && recognition.start(); }, { passive: false });
    $("#micBtn").addEventListener("touchend",  () => recognizing && recognition.stop());
  }
  // Photo
  $("#startCamBtn").addEventListener("click", startCamera);
  $("#snapBtn").addEventListener("click", snapPhoto);
  $("#filterSelect").addEventListener("change", (e) => applyFilter(e.target.value));
  $("#downloadPhotoBtn").addEventListener("click", () => downloadCanvas(photoCanvas, "my_photo.png"));
  // Draw
  setColor(brushColor);
  $$(".swatch").forEach(btn => btn.addEventListener("click", () => setColor(btn.dataset.color)));
  $("#brushSize").addEventListener("input", (e) => { brushSize = +e.target.value; });
  const start = (e) => { const p = canvasPos(e, drawCanvas); startDraw(p.x, p.y); };
  const move  = (e) => { const p = canvasPos(e, drawCanvas); moveDraw(p.x, p.y); };
  const end   = () => endDraw();
  drawCanvas.addEventListener("mousedown", start);
  drawCanvas.addEventListener("mousemove", move);
  window.addEventListener("mouseup", end);
  drawCanvas.addEventListener("touchstart", start, { passive: false });
  drawCanvas.addEventListener("touchmove", (e) => { e.preventDefault(); move(e); }, { passive: false });
  drawCanvas.addEventListener("touchend", end);
  $$(".sticker").forEach(b => b.addEventListener("click", () => addSticker(b.textContent)));
  $("#clearBtn").addEventListener("click", () => dctx.clearRect(0,0,drawCanvas.width, drawCanvas.height));
  $("#saveDrawingBtn").addEventListener("click", () => downloadCanvas(drawCanvas, "my_drawing.png"));
});

/* ========= Stepper helpers ========= */
let currentStep = 1;
function goToStep(n){ currentStep = n; $$(".step").forEach(s => s.classList.toggle("active", Number(s.dataset.step) === n)); const active = document.querySelector(`.step[data-step="${n}"]`); const focusable = active.querySelector("input,button,select,textarea"); focusable?.focus(); }
function stepBack(){ if (currentStep === 1) return; goToStep(currentStep - 1); }
