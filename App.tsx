import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "./supabase";
import { Crown, Coins, Home, Gamepad2, Trophy, User, ShieldCheck, LogOut, Gift, Menu, X, Sparkles, Lock, Users, Settings, RefreshCw } from "lucide-react";

type Profile = { id: string; display_name: string | null; role: string };
type Wallet = { balance: number };
type Player = { id: string; display_name: string | null; balance: number };
type Tab = "home" | "games" | "wallet" | "leaderboard" | "profile" | "admin";

const fmt = (n: number) => new Intl.NumberFormat("en-IN").format(n);

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [balance, setBalance] = useState(0);
  const [players, setPlayers] = useState<Player[]>([]);
  const [tab, setTab] = useState<Tab>("home");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bonusClaimed, setBonusClaimed] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [adminEmail, setAdminEmail] = useState("");
  const [coinAmount, setCoinAmount] = useState("100");
  const [coinReason, setCoinReason] = useState("Admin demo adjustment");
  const [targetUser, setTargetUser] = useState("");
  const [gamePick, setGamePick] = useState("red");
  const [gameResult, setGameResult] = useState("");

  const isAdmin = profile?.role === "admin";

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user) loadAccount();
    else { setProfile(null); setBalance(0); setPlayers([]); }
  }, [session?.user?.id]);

  async function loadAccount() {
    if (!supabase || !session?.user) return;
    const [{ data: p }, { data: w }, { data: tx }] = await Promise.all([
      supabase.from("profiles").select("id,display_name,role").eq("id", session.user.id).maybeSingle(),
      supabase.from("wallets").select("balance").eq("user_id", session.user.id).maybeSingle(),
      supabase.from("coin_transactions").select("id").eq("user_id", session.user.id).eq("kind", "daily_bonus").gte("created_at", new Date(new Date().setHours(0,0,0,0)).toISOString()).limit(1)
    ]);
    setProfile(p as Profile | null);
    setBalance((w as Wallet | null)?.balance ?? 0);
    setBonusClaimed(Boolean(tx?.length));
    if (p?.role === "admin") loadPlayers();
  }

  async function loadPlayers() {
    if (!supabase) return;
    const { data, error } = await supabase.from("admin_user_wallets").select("id,display_name,balance").order("balance", { ascending: false }).limit(100);
    if (!error && data) setPlayers(data as Player[]);
  }

  async function authenticate(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true); setMessage("");
    try {
      if (authMode === "signup") {
        const { error } = await supabase.auth.signUp({ email, password, options: { data: { display_name: displayName.trim() } } });
        if (error) throw error;
        setMessage("Signup request submitted. If email confirmation is enabled, please verify your email and then log in.");
        setAuthMode("login");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        setMessage("Login successful.");
      }
    } catch (err) { setMessage(err instanceof Error ? err.message : "Something went wrong."); }
    finally { setBusy(false); }
  }

  async function claimBonus() {
    if (!supabase) return;
    setBusy(true); setMessage("");
    const { data, error } = await supabase.rpc("claim_daily_bonus");
    if (error) setMessage(error.message);
    else { setMessage(`बधाई! ${data} virtual coins आपके wallet में जोड़ दिए गए।`); await loadAccount(); }
    setBusy(false);
  }

  async function adjustCoins(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true); setMessage("");
    const { error } = await supabase.rpc("admin_adjust_coins", {
      p_user_id: targetUser,
      p_amount: Number(coinAmount),
      p_reason: coinReason
    });
    if (error) setMessage(error.message);
    else { setMessage("Virtual coin balance updated."); await loadPlayers(); if (targetUser === session?.user.id) await loadAccount(); }
    setBusy(false);
  }

  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut(); setTab("home"); setMessage("You have signed out.");
  }

  function playPractice() {
    const colors = ["red", "blue", "green"];
    const result = colors[Math.floor(Math.random() * colors.length)];
    setGameResult(result === gamePick ? "Nice pick! This is a practice-only round. No coins are won or lost." : `The demo color was ${result}. Practice round only — no coins were used.`);
  }

  const navItems = useMemo(() => [
    { id: "home" as Tab, label: "Home", icon: Home },
    { id: "games" as Tab, label: "Games", icon: Gamepad2 },
    { id: "wallet" as Tab, label: "Wallet", icon: Coins },
    { id: "leaderboard" as Tab, label: "Ranks", icon: Trophy },
    { id: "profile" as Tab, label: "Profile", icon: User },
    ...(isAdmin ? [{ id: "admin" as Tab, label: "Admin", icon: ShieldCheck }] : [])
  ], [isAdmin]);

  if (!isSupabaseConfigured) return <SetupScreen />;
  if (!session) return <AuthScreen {...{ authMode, setAuthMode, email, setEmail, password, setPassword, displayName, setDisplayName, authenticate, busy, message }} />;

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#" onClick={e => {e.preventDefault();setTab("home");}}>
        <span className="brand-mark"><Crown size={23}/></span>
        <span><b>FX KRISHNA CLUB</b><small>PREMIUM VIRTUAL GAMING</small></span>
      </a>
      <div className="top-actions"><span className="online"><i/> LIVE ACCOUNT</span><button className="icon-btn mobile-only" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Menu">{mobileMenu ? <X/> : <Menu/>}</button></div>
    </header>
    <div className="layout">
      <aside className={mobileMenu ? "sidebar open" : "sidebar"}>
        <div className="side-user"><div className="avatar">{(profile?.display_name || session.user.email || "P").slice(0,1).toUpperCase()}</div><div><b>{profile?.display_name || "Player"}</b><small>{isAdmin ? "Super Admin" : "Member"}</small></div></div>
        <nav>{navItems.map(({id,label,icon:Icon}) => <button key={id} className={tab===id?"nav-item selected":"nav-item"} onClick={() => {setTab(id);setMobileMenu(false);setMessage("");}}><Icon size={17}/>{label}</button>)}</nav>
        <button className="nav-item signout" onClick={signOut}><LogOut size={17}/>Sign out</button>
      </aside>
      <main className="content">
        <section className="hero-row">
          <div><p className="eyebrow">नमस्ते / WELCOME BACK</p><h1>Your gaming <em>club.</em></h1><p className="muted">Play for fun. Challenge yourself. Enjoy virtual rewards.</p></div>
          <div className="balance-card"><span>VIRTUAL COIN BALANCE</span><strong><Coins size={25}/> {fmt(balance)}</strong><small>Coins have no cash value</small></div>
        </section>
        {message && <div className="notice">{message}</div>}
        {tab === "home" && <>
          <div className="bonus-banner"><div className="gift"><Gift/></div><div className="bonus-copy"><b>Daily welcome bonus</b><span>रोज़ाना 500 फ्री वर्चुअल कॉइन्स</span></div><button className="gold-btn" disabled={bonusClaimed || busy} onClick={claimBonus}>{bonusClaimed ? "CLAIMED ✓" : busy ? "PLEASE WAIT..." : "CLAIM 500 COINS"}</button></div>
          <SectionTitle eyebrow="EXPLORE" title="Popular games" subtitle=" / लोकप्रिय गेम"/>
          <div className="games-grid">
            <GameCard emoji="🎨" tag="QUICK PLAY" title="Color Challenge" hindi="रंगों का चैलेंज" onClick={() => setTab("games")}/>
            <GameCard emoji="🔢" tag="BRAIN GAME" title="Number Puzzle" hindi="नंबर पहेली" onClick={() => setTab("games")}/>
            <GameCard emoji="🧩" tag="PUZZLE" title="Memory Match" hindi="याददाश्त का खेल" onClick={() => setTab("games")}/>
          </div>
          <div className="safety-note"><ShieldCheck/><p><b>Virtual coins only</b><br/>No deposits, withdrawals, cash prizes or real-money betting. Coins have no cash value.</p></div>
        </>}
        {tab === "games" && <section className="panel"><SectionTitle eyebrow="GAME CENTER" title="Practice games" subtitle=" / अभ्यास गेम"/><p className="muted">एक छोटा practice round खेलें। इसमें कोई coin stake या reward नहीं है।</p><div className="practice-box"><div className="big-emoji">🎨</div><h3>Color Pick Practice</h3><p className="muted">अपना पसंदीदा रंग चुनें और practice result देखें।</p><div className="color-options">{["red","blue","green"].map(c=><button key={c} className={`color-choice ${c} ${gamePick===c?"chosen":""}`} onClick={()=>{setGamePick(c);setGameResult("");}}>{c}</button>)}</div><button className="gold-btn" onClick={playPractice}>TRY PRACTICE ROUND</button>{gameResult && <div className="notice">{gameResult}</div>}</div></section>}
        {tab === "wallet" && <section className="panel"><SectionTitle eyebrow="MY WALLET" title="Virtual coin wallet"/><div className="wallet-total"><span>AVAILABLE BALANCE</span><strong>🪙 {fmt(balance)}</strong><small>Only virtual points — no cash value.</small></div><p className="muted">Daily bonus is credited by a protected database function. Your balance is stored in Supabase.</p></section>}
        {tab === "leaderboard" && <section className="panel"><SectionTitle eyebrow="COMMUNITY" title="Leaderboard" subtitle=" / टॉप खिलाड़ी"/><p className="muted">Top members by virtual coin balance.</p>{players.length ? players.slice(0,20).map((p,i)=><div className="rank-row" key={p.id}><b>#{i+1}</b><span>{p.display_name || "Player"}</span><strong>{fmt(p.balance)} 🪙</strong></div>) : <p className="muted">Leaderboard will appear after members join. Sample scores are not displayed.</p>}</section>}
        {tab === "profile" && <section className="panel"><SectionTitle eyebrow="MY ACCOUNT" title="Profile / प्रोफाइल"/><div className="profile-row"><div className="avatar large">{(profile?.display_name || session.user.email || "P").slice(0,1).toUpperCase()}</div><div><b>{profile?.display_name || "Player"}</b><p className="muted">{session.user.email}</p><span className="role-pill">{isAdmin ? "ADMIN" : "MEMBER"}</span></div></div><div className="rank-row"><span>Language / भाषा</span><strong>Hindi + English</strong></div><div className="rank-row"><span>Account type</span><strong>Registered</strong></div></section>}
        {tab === "admin" && isAdmin && <section className="panel"><SectionTitle eyebrow="CONTROL CENTER" title="Admin dashboard"/><div className="admin-stats"><div><Users/><b>{players.length}</b><small>Loaded users</small></div><div><Coins/><b>{fmt(players.reduce((a,p)=>a+p.balance,0))}</b><small>Coins in listed wallets</small></div></div><div className="admin-head"><h3>User & coin management</h3><button className="refresh-btn" onClick={loadPlayers}><RefreshCw size={15}/> Refresh</button></div><form className="admin-form" onSubmit={adjustCoins}><label>Target user UUID<input value={targetUser} onChange={e=>setTargetUser(e.target.value)} placeholder="Paste user UUID" required/></label><label>Coin adjustment (+/-)<input type="number" value={coinAmount} onChange={e=>setCoinAmount(e.target.value)} required/></label><label>Reason<input value={coinReason} onChange={e=>setCoinReason(e.target.value)} required/></label><button className="gold-btn" disabled={busy}>UPDATE VIRTUAL COINS</button></form><div className="user-list">{players.map(p=><button className="user-line" key={p.id} onClick={()=>setTargetUser(p.id)}><span><b>{p.display_name || "Player"}</b><small>{p.id}</small></span><strong>{fmt(p.balance)} 🪙</strong></button>)}</div><p className="muted tiny">Admin changes are logged in coin_transactions. Only admin-role accounts can call the protected adjustment function.</p></section>}
        <footer><b>FX KRISHNA CLUB</b><span>Virtual coins only · No cash value · Play responsibly</span></footer>
      </main>
    </div>
  </div>;
}

function SetupScreen() {
  return <div className="center-screen"><div className="setup-card"><div className="brand-mark"><Crown/></div><p className="eyebrow">PROJECT SETUP</p><h1>FX KRISHNA CLUB</h1><p className="muted">आपका frontend तैयार है। अब इसे अपने Supabase project से connect करना है।</p><div className="setup-step"><b>1. Supabase project बनाएं</b><a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Open Supabase Dashboard ↗</a></div><div className="setup-step"><b>2. SQL Editor में setup.sql चलाएं</b><span>ZIP के supabase folder में setup.sql मिलेगा।</span></div><div className="setup-step"><b>3. Netlify में दो environment variables डालें</b><code>VITE_SUPABASE_URL</code><code>VITE_SUPABASE_ANON_KEY</code></div><p className="tiny muted">Service role key कभी भी frontend या Netlify public variables में न डालें।</p></div></div>;
}

function AuthScreen(props: any) {
  return <div className="center-screen"><div className="auth-card"><div className="brand-mark"><Crown/></div><p className="eyebrow">WELCOME TO</p><h1>FX KRISHNA CLUB</h1><p className="muted">Premium virtual gaming · Hindi + English</p><div className="auth-switch"><button className={props.authMode==="login"?"active":""} onClick={()=>props.setAuthMode("login")}>Login</button><button className={props.authMode==="signup"?"active":""} onClick={()=>props.setAuthMode("signup")}>Create account</button></div><form onSubmit={props.authenticate} className="auth-form">{props.authMode==="signup" && <label>Display name<input value={props.displayName} onChange={(e:any)=>props.setDisplayName(e.target.value)} placeholder="Your name" required maxLength={40}/></label>}<label>Email<input type="email" value={props.email} onChange={(e:any)=>props.setEmail(e.target.value)} placeholder="you@example.com" required/></label><label>Password<input type="password" value={props.password} onChange={(e:any)=>props.setPassword(e.target.value)} placeholder="At least 8 characters" minLength={8} required/></label><button className="gold-btn full" disabled={props.busy}>{props.busy?"PLEASE WAIT...":props.authMode==="login"?"LOGIN":"CREATE ACCOUNT"}</button></form>{props.message && <div className="notice">{props.message}</div>}<p className="tiny muted"><Lock size={12}/> Protected by Supabase Authentication. Virtual coins only; no cash value.</p></div></div>;
}

function SectionTitle({eyebrow,title,subtitle=""}:{eyebrow:string,title:string,subtitle?:string}) { return <div className="section-title"><p className="eyebrow">{eyebrow}</p><h2>{title}<span>{subtitle}</span></h2></div>; }
function GameCard({emoji,tag,title,hindi,onClick}:{emoji:string,tag:string,title:string,hindi:string,onClick:()=>void}) { return <button className="game-card" onClick={onClick}><span className="game-emoji">{emoji}</span><span className="game-tag">{tag}</span><b>{title}</b><small>{hindi}</small><span className="play-link">OPEN GAME ↗</span></button>; }
