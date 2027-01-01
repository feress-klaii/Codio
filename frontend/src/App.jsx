import { useState, useEffect } from "react";
import "./App.css";
import Landing from "./pages/Landing";
import LevelSelect from "./pages/LevelSelect";
import Level from "./pages/Level";
import { api } from "./data/levels";

export default function App() {
  const [screen,setScreen]=useState("landing");
  const [levels,setLevels]=useState([]);
  const [selected,select]=useState(null);
  const [error,setError]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    api.get("/levels",{signal:controller.signal}).then(({data})=>setLevels(data))
      .catch(()=>{if(!controller.signal.aborted) setError(true)});
    return ()=>controller.abort();
  },[]);
  if(screen==="landing") return <Landing setScreen={setScreen} levels={levels}/>;
  if(!levels.length) return <main style={{padding:"3rem"}} role="status">
    {error ? "Cannot load Codio missions. Start the P0 API and retry." : "Loading missions…"}
    {error && <button className="btn" onClick={()=>location.reload()}>RETRY</button>}
  </main>;
  if(screen==="level") return <Level key={selected.id} level={selected} orderedLevels={levels} setScreen={setScreen}/>;
  return <LevelSelect setScreen={setScreen} orderedLevels={levels}
    goToLevel={l=>{select(l);setScreen("level")}}/>;
}
