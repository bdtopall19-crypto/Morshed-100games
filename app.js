const miniCatalog=["Snake", "Flappy Bird", "Pong", "Breakout", "Tetris", "2048", "Minesweeper", "Sudoku", "Memory Match", "Simon Says", "Tic Tac Toe", "Connect Four", "Rock Paper Scissors", "Guess the Number", "Coin Toss", "Dice Duel", "Higher or Lower", "Hangman", "Word Scramble", "Typing Race", "Reaction Test", "Math Sprint", "Color Match", "Odd One Out", "Quick Tap", "Whack-a-Mole", "Pattern Recall", "Sequence Master", "Spot the Difference", "Trivia Quiz", "Checkers", "Four-in-a-Row", "Reversi", "Five in a Row", "Nine Men's Morris", "Dots and Boxes", "Battleship", "Dominoes", "Backgammon", "Chinese Checkers", "Solitaire", "FreeCell", "Spider Solitaire", "Hearts", "Crazy Eights", "War Card Game", "Go Fish", "Old Maid", "Memory Cards", "Blackjack Mini", "Mini Poker", "Roulette Demo", "Slot Spin", "Lucky Wheel", "Bingo", "Keno Demo", "Ludo Mini", "Chess Puzzle", "Knight Tour", "Maze Runner", "迷宫 Maze", "Platform Jumper", "Endless Runner", "Space Shooter", "Asteroid Dodge", "Cannon Shot", "Target Practice", "Bubble Pop", "Balloon Burst", "Brick Smash", "Color Switch", "Stack Tower", "Helix Jump", "Knife Hit", "Fruit Slice", "Fishing Frenzy", "Duck Hunt Mini", "Car Racing", "Drift Challenge", "Bike Race", "Parking Master", "Pool 8-Ball", "Air Hockey", "Table Tennis", "Mini Golf", "Bowling", "Basketball Shot", "Penalty Shootout", "Darts", "Archery", "Jigsaw Puzzle", "Tile Match", "Block Puzzle", "Word Search", "Crossword Mini", "Anagram Challenge", "Flag Quiz", "Geography Quiz", "Science Quiz", "General Knowledge"];
const $=id=>document.getElementById(id);
const socket=io();let room=null,selected=null;
const gameSelect=$("game");
miniCatalog.forEach((name,i)=>{const o=document.createElement("option");o.value="mini-"+String(i+1).padStart(3,"0");o.textContent=`🎮 ${i+1}. ${name}`;gameSelect.append(o);});

const titles={poker:"♠ Poker",blackjack:"🂡 Blackjack",slots:"🎰 Slot Machine",roulette:"🎡 Roulette",ludo:"🎲 Ludo",chess:"♟ Chess",tictactoe:"⭕ Tic Tac Toe"};
miniCatalog.forEach((name,i)=>titles["mini-"+String(i+1).padStart(3,"0")]=`${i+1}. ${name}`);
let demoCoins=Number(localStorage.getItem("mdmc_demo_coins"));
if(!Number.isFinite(demoCoins)||demoCoins<0)demoCoins=10000;
function saveCoins(){localStorage.setItem("mdmc_demo_coins",String(demoCoins));$("lobbyCoins").textContent=demoCoins.toLocaleString();const el=$("tableCoins");if(el)el.textContent=demoCoins.toLocaleString();}
saveCoins();
const bonusKey="mdmc_bonus_day";
const bonusBtn=document.createElement("button");bonusBtn.id="dailyBonus";bonusBtn.className="secondary";bonusBtn.textContent="🎁 Daily Demo Bonus +500";
$("lobby").insertBefore(bonusBtn,$("message"));
bonusBtn.onclick=()=>{const today=new Date().toISOString().slice(0,10);if(localStorage.getItem(bonusKey)===today){say("আজকের Daily Bonus নেওয়া হয়েছে।");return;}demoCoins+=500;localStorage.setItem(bonusKey,today);saveCoins();say("+500 Demo Coins যোগ হয়েছে!");};
$("gameSearch").addEventListener("input",()=>{const q=$("gameSearch").value.toLowerCase();[...gameSelect.options].forEach(o=>o.hidden=!o.textContent.toLowerCase().includes(q));});
function say(t){$("message").textContent=t||""}
function enter(r){room=r;saveCoins();$("lobby").classList.add("hidden");$("table").classList.remove("hidden");render()}
function create(){socket.emit("createRoom",{name:$("name").value,game:$("game").value},res=>res.error?say(res.error):enter(res.room))}
function join(){socket.emit("joinRoom",{name:$("name").value,roomCode:$("roomCode").value.trim()},res=>res.error?say(res.error):enter(res.room))}
$("create").onclick=create;$("join").onclick=join;
socket.on("roomUpdate",r=>{if(room&&r.code===room.code){room=r;render()}});
socket.on("chatMessage",m=>appendChat(`${m.name}: ${m.message}`));
function appendChat(t){const log=$("chatLog");if(!log)return;const p=document.createElement("p");p.textContent=t;log.append(p);log.scrollTop=log.scrollHeight;}
async function sendChat(){
 const input=$("chatInput"),msg=input.value.trim();if(!msg)return;
 const isAI=/^\/ai\b|^ai:/i.test(msg);
 if(isAI){
   const question=msg.replace(/^\/ai\s*|^ai:\s*/i,"").trim()||"এই গেমটি কীভাবে খেলব?";
   appendChat("আপনি (AI): "+question);input.value="";
   appendChat("AI Assistant: ভাবছি...");
   const log=$("chatLog");
   try{
     const res=await fetch("/api/ai/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:question,game:room?.game||"Lobby",status:room?.state?.status||""})});
     const data=await res.json();
     if(!res.ok)throw new Error(data.error||"AI request failed");
     if(log.lastChild?.textContent==="AI Assistant: ভাবছি...")log.removeChild(log.lastChild);
     appendChat("AI Assistant: "+data.answer);
   }catch(err){
     if(log.lastChild?.textContent==="AI Assistant: ভাবছি...")log.removeChild(log.lastChild);
     appendChat("AI Assistant: "+(err.message||"AI এখন পাওয়া যাচ্ছে না। Render Environment-এ OPENAI_API_KEY সেট করুন।"));
   }
   return;
 }
 socket.emit("chatMessage",{message:msg},res=>{if(res?.error)appendChat("System: "+res.error)});input.value="";
}
$("sendChat").onclick=sendChat;$("chatInput").addEventListener("keydown",e=>{if(e.key==="Enter")sendChat()});
function act(type,data={}){
 const cost=(room?.game==="slots"||room?.game==="roulette")&&type==="spin"?10:room?.game.startsWith("mini-")&&type==="playRound"?2:0;
 if(cost&&demoCoins<cost){alert("Demo Coins পর্যাপ্ত নেই। Daily Bonus নিতে লবি থেকে ফিরে আসুন।");return;}
 if(cost){demoCoins-=cost;saveCoins();}
 socket.emit("action",{type,data},res=>{if(res?.error){if(cost){demoCoins+=cost;saveCoins()}alert(res.error);return;}
  if(room?.game==="slots"&&type==="spin"&&room.state?.last?.every(x=>x===room.state.last[0])){demoCoins+=100;saveCoins();}
  if(room?.game==="roulette"&&type==="spin"&&room.state?.last===0){demoCoins+=50;saveCoins();}
 });
}
$("copy").onclick=()=>navigator.clipboard?.writeText(room.code);
$("back").onclick=()=>{socket.emit("leaveRoom",{},()=>{});room=null;$("table").classList.add("hidden");$("lobby").classList.remove("hidden")};
$("reset").onclick=()=>act("reset");
function render(){
 $("code").textContent=room.code;$("gameTitle").textContent=titles[room.game];$("status").textContent=room.state.status||"";
 $("playerList").innerHTML=room.players.map(p=>`<span class="player">${esc(p.name)}${p.id===room.host?" 👑":""} • ${p.points} pts</span>`).join("");
 const s=room.state,area=$("gameArea"),actions=$("actions");actions.innerHTML="";
 const btn=(label,type)=>{const b=document.createElement("button");b.textContent=label;b.onclick=()=>act(type);actions.append(b)};
 if(room.game==="slots"){area.innerHTML=`<div class="result">${s.last?.join("　")||"🎰 🎰 🎰"}</div><p>তিনটি একই প্রতীক এলে Demo Jackpot!</p>`;btn("SPIN","spin")}
 if(room.game==="roulette"){area.innerHTML=`<div class="result">${s.last===null?"🎡":s.last}</div><p class="history">সাম্প্রতিক ফল: ${(s.history||[]).join(" • ")||"এখনো নেই"}</p>`;btn("SPIN WHEEL","spin")}
 if(room.game==="blackjack"){area.innerHTML=handMarkup("Dealer",s.dealer)+room.players.map(p=>handMarkup(p.name,s.hands?.[p.id])).join("")+`<p>আপনার কার্ডের মান: ${value(s.hands?.[socket.id]||[])}</p>`;btn("DEAL","deal");btn("HIT","hit")}
 if(room.game==="poker"){area.innerHTML=`<h3>Community Cards</h3>${cards(s.community)}<h3>Players</h3>`+room.players.map(p=>handMarkup(p.name,s.hands?.[p.id])).join("")+`<p>এটি সহজ multiplayer card-deal demo; পূর্ণ betting/hand ranking এখনো নেই।</p>`;btn("DEAL CARDS","deal")}
 if(room.game==="ludo"){area.innerHTML=`<div class="result">🎲 ${s.dice??"?"}</div><p>বর্তমান পালা: ${esc(room.players[s.turn]?.name||"Player")}</p><div class="cards">${room.players.map((p,i)=>`<div class="card">${esc(p.name)}<br>🔴 ${s.pawns[i]??0}</div>`).join("")}</div>`;btn("ROLL DICE","roll")}
 if(room.game==="tictactoe"){
 area.innerHTML=`<div class="ttt">${s.board.map((v,i)=>`<button class="tttcell" data-i="${i}" ${v||s.winner?"disabled":""}>${v||"·"}</button>`).join("")}</div><p>${esc(s.status)} • ${room.players.length===1?"আপনি X, AI O":"অনলাইন পালাক্রমে খেলুন"}</p>`;
 area.querySelectorAll(".tttcell").forEach(el=>el.onclick=()=>{act("move",{index:+el.dataset.i});if(room.players.length===1)setTimeout(()=>act("aiMove"),250)});
 }
 if(room.game.startsWith("mini-")){
   const n=Number(room.game.slice(5)),name=miniCatalog[n-1]||"Mini Game";
   const scoreRows=room.players.map(p=>`<div class="player">${esc(p.name)}: ${(s.scores||{})[p.id]||0} pts</div>`).join("");
   area.innerHTML=`<div class="result">🎮 ${esc(name)}</div><p>${esc(s.status||"খেলা শুরু করতে Play Round চাপুন।")}</p><p class="history">Round: ${s.round||0} • ${esc(s.result||"এখনো কোনো ফল নেই")}</p><h3>🏆 Room Scoreboard</h3><div class="scoreboard">${scoreRows}</div><p>এটি সব ১০০টি গেমের জন্য সংযুক্ত Multiplayer prototype round system। প্রতিটি গেমের নিজস্ব নিয়মভিত্তিক gameplay আলাদাভাবে তৈরি করতে হবে। প্রতি রাউন্ডে ২ Demo Coin খরচ (স্থানীয় wallet)।</p>`;
   btn("PLAY ROUND","playRound");
 }
 if(room.game==="chess"){area.innerHTML=chessBoard(s.board);area.querySelectorAll(".sq").forEach(el=>el.onclick=()=>{const r=+el.dataset.r,c=+el.dataset.c;if(!selected){if(s.board[r][c]){selected=[r,c];render()} }else{act("move",{from:selected,to:[r,c]});selected=null}});if(selected){const el=area.querySelector(`[data-r="${selected[0]}"][data-c="${selected[1]}"]`);el?.classList.add("selected")};area.insertAdjacentHTML("beforeend",`<p>${s.turn==="w"?"সাদা":"কালো"} খেলোয়াড়ের পালা • ঘুঁটি নির্বাচন করে গন্তব্য ঘর চাপুন</p>`)}
}
function cards(a){return `<div class="cards">${(a||[]).map(c=>`<div class="card ${"♥♦".includes(c.s)?"red":""}">${c.r||"?"}<br>${c.s||""}</div>`).join("")||"<span>কার্ড এখনো ডিল হয়নি</span>"}</div>`}
function handMarkup(name,h){return `<div><b>${esc(name)}</b>${cards(h)}</div>`}
function value(hand){let n=0,a=0;(hand||[]).forEach(c=>{if(c.r==="A"){n+=11;a++}else n+=["K","Q","J"].includes(c.r)?10:(+c.r||0)});while(n>21&&a-- >0)n-=10;return n}
function chessBoard(b){const glyph={K:"♔",Q:"♕",R:"♖",B:"♗",N:"♘",P:"♙",k:"♚",q:"♛",r:"♜",b:"♝",n:"♞",p:"♟"};return `<div class="board">${b.map((row,r)=>row.map((p,c)=>`<div class="sq ${(r+c)%2?"dark":"light"}" data-r="${r}" data-c="${c}">${glyph[p]||""}</div>`).join("")).join("")}</div>`}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
