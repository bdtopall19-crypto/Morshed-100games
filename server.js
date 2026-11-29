const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const allowedOrigin = process.env.CLIENT_ORIGIN;
const io = new Server(server, {
  cors: { origin: allowedOrigin ? allowedOrigin.split(",").map(x => x.trim()) : true, methods: ["GET","POST"] },
  pingInterval: 25000,
  pingTimeout: 20000
});
app.use(express.json({ limit: "12kb" }));
app.use(express.static("public"));
app.get("/health", (_, res) => res.json({ ok: true, service: "MD MORSHED CASINO", ai: Boolean(process.env.OPENAI_API_KEY) }));
app.get("/api/ai/status", (_, res) => res.json({ enabled: Boolean(process.env.OPENAI_API_KEY), model: process.env.OPENAI_MODEL || "gpt-4o-mini" }));

// AI keys stay on the server. Never place OPENAI_API_KEY in browser JavaScript.
app.post("/api/ai/chat", async (req, res) => {
  try {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return res.status(503).json({ error: "AI API Key সেট করা হয়নি। Render-এর Environment-এ OPENAI_API_KEY যোগ করুন।" });
    const message = String(req.body?.message || "").trim().slice(0, 1200);
    const game = String(req.body?.game || "Lobby").slice(0, 60);
    const status = String(req.body?.status || "").slice(0, 240);
    if (!message) return res.status(400).json({ error: "প্রশ্ন লিখুন।" });
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0.6,
        max_tokens: 450,
        messages: [
          { role: "system", content: "তুমি MD MORSHED CASINO-এর বাংলা AI সহকারী। সংক্ষিপ্ত, বন্ধুত্বপূর্ণ বাংলায় উত্তর দাও। বর্তমান গেমের নিয়ম, ওয়েবসাইট ব্যবহার ও সমস্যা সমাধানে সাহায্য করো। বাস্তব টাকা, জুয়া, নিশ্চিত জেতার কৌশল বা আর্থিক লাভের প্রতিশ্রুতি দেবে না। এই সাইটটি Demo Coins ভিত্তিক free-play।" },
          { role: "user", content: `বর্তমান গেম: ${game}
গেমের অবস্থা: ${status}
ব্যবহারকারীর প্রশ্ন: ${message}` }
        ]
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return res.status(response.status === 429 ? 429 : 502).json({ error: data.error?.message || "AI সার্ভিসে সমস্যা হয়েছে। পরে আবার চেষ্টা করুন।" });
    const answer = data.choices?.[0]?.message?.content?.trim();
    if (!answer) return res.status(502).json({ error: "AI থেকে উত্তর পাওয়া যায়নি।" });
    res.json({ answer });
  } catch (err) {
    console.error("AI request failed:", err.message);
    res.status(502).json({ error: "AI সার্ভারের সঙ্গে সংযোগ করা যায়নি।" });
  }
});

const rooms = new Map();
const miniGames = Array.from({length:100},(_,i)=>"mini-"+String(i+1).padStart(3,"0"));
const games = ["poker","blackjack","slots","roulette","ludo","chess","tictactoe",...miniGames];
const code = () => Math.random().toString(36).slice(2,7).toUpperCase();
const deck = () => {
  const suits=["♠","♥","♦","♣"], ranks=["A","2","3","4","5","6","7","8","9","10","J","Q","K"];
  return suits.flatMap(s=>ranks.map(r=>({r,s}))).sort(()=>Math.random()-.5);
};
function freshGame(type) {
  if(type==="chess") return { board: chessStart(), turn:"w", status:"চালের অপেক্ষায়" };
  if(type==="tictactoe") return { board:Array(9).fill(""), turn:"X", status:"X-এর পালা", winner:null };
  if(type.startsWith("mini-")) return {round:0,result:null,status:"Play Round চাপুন",scores:{},lastPlayer:null};
  if(type==="ludo") return { turn:0, dice:null, pawns:[0,0,0,0], status:"ডাইস ফেলুন" };
  if(type==="blackjack") return { deck:deck(), hands:{}, dealer:[], status:"Deal চাপুন" };
  if(type==="poker") return { deck:deck(), hands:{}, community:[], status:"Deal চাপুন" };
  if(type==="roulette") return { last:null, history:[], status:"Spin চাপুন" };
  return { last:null, history:[], status:"Spin চাপুন" };
}
function chessStart(){
 const rows=[
 "rnbqkbnr".split(""), "pppppppp".split(""),
 ...Array.from({length:4},()=>Array(8).fill("")),
 "PPPPPPPP".split(""), "RNBQKBNR".split("")
 ];
 return rows;
}
function publicRoom(room){
 return { code:room.code, game:room.game, host:room.host,
   players:[...room.players.values()].map(p=>({id:p.id,name:p.name,points:p.points})),
   state:room.state };
}
function sendRoom(room){ io.to(room.code).emit("roomUpdate", publicRoom(room)); }
function removeFromCurrentRoom(socket){
  const oldCode=socket.data.room;
  if(!oldCode) return;
  const oldRoom=rooms.get(oldCode);
  if(oldRoom){
    oldRoom.players.delete(socket.id);
    if(!oldRoom.players.size) rooms.delete(oldCode);
    else {
      if(oldRoom.host===socket.id) oldRoom.host=oldRoom.players.keys().next().value;
      sendRoom(oldRoom);
    }
  }
  socket.leave(oldCode);
  delete socket.data.room;
}
function dealCard(d){ return d.pop() || {r:"?",s:"?"}; }
io.on("connection", socket=>{
 socket.on("createRoom", ({name,game}={}, cb)=>{
   removeFromCurrentRoom(socket);
   if(!games.includes(game)) return cb?.({error:"গেম নির্বাচন করুন"});
   let roomCode=code();
   while(rooms.has(roomCode)) roomCode=code();
   const room={code:roomCode,game,host:socket.id,players:new Map(),state:freshGame(game)};
   const cleanName=String(name||"Player").replace(/[<>]/g,"").trim().slice(0,18)||"Player";
   room.players.set(socket.id,{id:socket.id,name:cleanName,points:1000});
   rooms.set(roomCode,room); socket.join(roomCode); socket.data.room=roomCode;
   cb?.({room:publicRoom(room)}); sendRoom(room);
 });
 socket.on("joinRoom", ({name,roomCode}={},cb)=>{
   const room=rooms.get(String(roomCode||"").toUpperCase());
   if(!room) return cb?.({error:"Room পাওয়া যায়নি"});
   if(room.players.size>=4) return cb?.({error:"এই Room পূর্ণ (সর্বোচ্চ ৪ জন)"});
   removeFromCurrentRoom(socket);
   const cleanName=String(name||"Player").replace(/[<>]/g,"").trim().slice(0,18)||"Player";
   room.players.set(socket.id,{id:socket.id,name:cleanName,points:1000});
   socket.join(room.code); socket.data.room=room.code;
   cb?.({room:publicRoom(room)}); sendRoom(room);
 });
 socket.on("leaveRoom", (_, cb)=>{ removeFromCurrentRoom(socket); cb?.({ok:true}); });
 socket.on("chatMessage", ({message}={}, cb)=>{
   const room=rooms.get(socket.data.room), player=room?.players.get(socket.id);
   if(!room||!player) return cb?.({error:"আগে Room-এ যোগ দিন"});
   const msg=String(message||"").trim().slice(0,240);
   if(!msg) return cb?.({error:"মেসেজ লিখুন"});
   io.to(room.code).emit("chatMessage",{name:player.name,message:msg,at:Date.now()}); cb?.({ok:true});
 });
 socket.on("selectGame", ({game}={},cb)=>{
   const room=rooms.get(socket.data.room);
   if(!room || room.host!==socket.id) return cb?.({error:"শুধু Host গেম বদলাতে পারবেন"});
   if(!games.includes(game)) return cb?.({error:"Invalid game"});
   room.game=game; room.state=freshGame(game); sendRoom(room); cb?.({ok:true});
 });
 socket.on("action", ({type,data}={},cb)=>{
   const room=rooms.get(socket.data.room), player=room?.players.get(socket.id);
   if(!room||!player) return cb?.({error:"আগে Room-এ যোগ দিন"});
   const s=room.state, game=room.game, players=[...room.players.values()];
   if(type==="reset"){ room.state=freshGame(game); sendRoom(room); return cb?.({ok:true}); }
   if(game.startsWith("mini-") && type==="playRound"){
     const outcomes=[
       {text:"রাউন্ড জিতেছেন 🏆",points:10},
       {text:"ভালো চেষ্টা! 🎯",points:3},
       {text:"ড্র হয়েছে 🤝",points:5},
       {text:"পরের রাউন্ডে চেষ্টা করুন ⭐",points:1}
     ];
     const outcome=outcomes[Math.floor(Math.random()*outcomes.length)];
     s.round=(s.round||0)+1;
     s.lastPlayer=player.name;
     s.result=player.name+" — "+outcome.text+" (+"+outcome.points+" pts)";
     s.scores=s.scores||{};
     s.scores[socket.id]=(s.scores[socket.id]||0)+outcome.points;
     player.points=(player.points||0)+outcome.points;
     s.status="Round "+s.round+" সম্পন্ন";
   } else if(game==="slots" && type==="spin"){
     const symbols=["🍒","🍋","🍇","🔔","7️⃣","⭐"];
     s.last=Array.from({length:3},()=>symbols[Math.floor(Math.random()*symbols.length)]);
     s.status=s.last.every(x=>x===s.last[0])?"জ্যাকপট!":"আবার চেষ্টা করুন";
   } else if(game==="roulette" && type==="spin"){
     s.last=Math.floor(Math.random()*37); s.history=[s.last,...s.history].slice(0,8);
     s.status=s.last===0?"সবুজ ০":(s.last%2?"লাল/কালো টেবিল ফল":"রুলেট ফল");
   } else if(game==="blackjack" && type==="deal"){
     s.deck=deck(); s.hands={}; s.dealer=[dealCard(s.deck),dealCard(s.deck)];
     players.forEach(p=>s.hands[p.id]=[dealCard(s.deck),dealCard(s.deck)]);
     s.status="নিজের কার্ড দেখুন";
   } else if(game==="blackjack" && type==="hit"){
     if(!s.hands[socket.id]) return cb?.({error:"আগে Deal করুন"});
     s.hands[socket.id].push(dealCard(s.deck)); s.status=handValue(s.hands[socket.id])>21?"Bust!":"কার্ড নেওয়া হয়েছে";
   } else if(game==="poker" && type==="deal"){
     s.deck=deck(); s.community=[dealCard(s.deck),dealCard(s.deck),dealCard(s.deck),dealCard(s.deck),dealCard(s.deck)];
     s.hands={}; players.forEach(p=>s.hands[p.id]=[dealCard(s.deck),dealCard(s.deck)]);
     s.status="কার্ড বিতরণ হয়েছে — এটি ডেমো ডিল";
   } else if(game==="ludo" && type==="roll"){
     if(s.turn!==players.findIndex(p=>p.id===socket.id)) return cb?.({error:"এখন আপনার পালা নয়"});
     s.dice=1+Math.floor(Math.random()*6); s.status=player.name+" পেয়েছেন "+s.dice;
     s.pawns[s.turn]=(s.pawns[s.turn]+s.dice)%57;
     s.turn=(s.turn+1)%players.length;
   } else if(game==="tictactoe" && type==="move"){
     const i=Number(data?.index);
     if(!Number.isInteger(i)||i<0||i>8||s.board[i]||s.winner) return cb?.({error:"এই ঘরে চাল দেওয়া যাবে না"});
     const expected=players.length>1 ? (players.findIndex(p=>p.id===socket.id)%2===0?"X":"O") : "X";
     if(s.turn!==expected) return cb?.({error:"এখন আপনার পালা নয়"});
     s.board[i]=s.turn; s.winner=tttWinner(s.board);
     s.status=s.winner ? (s.winner==="draw"?"ড্র হয়েছে":s.winner+" জিতেছে") : "চাল সম্পন্ন";
     if(!s.winner) s.turn=s.turn==="X"?"O":"X";
   } else if(game==="tictactoe" && type==="aiMove"){
     if(players.length>1) return cb?.({error:"AI চাল একক খেলোয়াড়ের Room-এ চালু"});
     if(s.turn!=="O"||s.winner) return cb?.({error:"এখন AI-এর পালা নয়"});
     const difficulty = ["easy", "medium", "hard"].includes(data?.difficulty) ? data.difficulty : "hard";
     let i = bestTttMove(s.board);
     if (difficulty === "easy" || (difficulty === "medium" && Math.random() < 0.35)) {
       const open = s.board.map((v,idx)=>v? -1:idx).filter(idx=>idx>=0);
       if (open.length) i = open[Math.floor(Math.random()*open.length)];
     }
     if(i>=0) s.board[i]="O";
     s.winner=tttWinner(s.board); s.status=s.winner ? (s.winner==="draw"?"ড্র হয়েছে":"AI জিতেছে") : "আপনার পালা";
     if(!s.winner) s.turn="X";
   } else if(game==="chess" && type==="move"){
     const {from,to}=data||{};
     if(!from||!to) return cb?.({error:"চাল নির্বাচন করুন"});
     const [fr,fc]=from, [tr,tc]=to;
     if(![fr,fc,tr,tc].every(Number.isInteger)||[fr,fc,tr,tc].some(n=>n<0||n>7)) return cb?.({error:"ভুল চাল"});
     const piece=s.board[fr][fc];
     if(!piece) return cb?.({error:"ওই ঘরে কোনো ঘুঁটি নেই"});
     if((s.turn==="w") !== (piece===piece.toUpperCase())) return cb?.({error:"অন্য খেলোয়াড়ের পালা"});
     s.board[tr][tc]=piece; s.board[fr][fc]=""; s.turn=s.turn==="w"?"b":"w"; s.status="চাল সম্পন্ন";
   } else return cb?.({error:"এই অ্যাকশনটি এই গেমে নেই"});
   sendRoom(room); cb?.({ok:true});
 });
 socket.on("disconnect",()=>{ removeFromCurrentRoom(socket); });
});
function tttWinner(b){
 const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
 for(const [a,c,d] of lines) if(b[a]&&b[a]===b[c]&&b[a]===b[d]) return b[a];
 return b.every(Boolean)?"draw":null;
}
function bestTttMove(board){
 let best=-Infinity,choice=-1;
 function score(b,turn,depth){const w=tttWinner(b);if(w==="O")return 10-depth;if(w==="X")return depth-10;if(w==="draw")return 0;let vals=[];for(let i=0;i<9;i++)if(!b[i]){b[i]=turn;vals.push(score(b,turn==="O"?"X":"O",depth+1));b[i]="";}return turn==="O"?Math.max(...vals):Math.min(...vals);}
 for(let i=0;i<9;i++)if(!board[i]){board[i]="O";const v=score(board,"X",0);board[i]="";if(v>best){best=v;choice=i;}}
 return choice;
}
function handValue(hand){
 let total=0,aces=0;
 for(const c of hand){ if(c.r==="A"){total+=11;aces++;} else total+=["K","Q","J"].includes(c.r)?10:(Number(c.r)||0); }
 while(total>21&&aces){total-=10;aces--;} return total;
}
const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
  console.log("MD MORSHED CASINO running on " + PORT);
});
