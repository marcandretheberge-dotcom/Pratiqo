// Local test edition only. Same prices, ticket IDs, calendar and validation as
// the installed app. This device ledger never establishes a paid entitlement.
const {balance, fare, book, newLedger, validLedger, withMonthlyCoins} = require("travel-coins");
const key="yopratiqo:semester:wallet:v1", marker=key+":created";
function ticket(data, stop) {
  return stop==="u01" ? "flight:"+data.courseId : "trip:"+data.courseId+":"+stop;
}
const tickets=window.weekData.acceptedTickets;
async function transaction(id, expected) {
  if(!navigator.locks)throw Error("Cannot reserve wallet");
  return navigator.locks.request(key,()=>{
    const now=Date.now(), raw=localStorage.getItem(key);
    if(raw===null && localStorage.getItem(marker)!==null) throw Error("Missing wallet");
    const saved=raw===null?newLedger(now):JSON.parse(raw);
    if(!validLedger(saved,tickets)||saved.some((x,i)=>!x.amount||x.at>now||(i>0&&x.at<saved[i-1].at))) throw Error("Invalid wallet");
    const ledger=withMonthlyCoins(saved,now);
    const total=balance(ledger), cost=fare(ledger,id);
    if(!tickets.includes(id))throw Error("Unknown ticket");
    if(expected!==undefined&&cost&&(total!==expected.total||cost!==expected.cost))throw Error("Balance changed");
    const next=expected?book(ledger,id,now):ledger;
    const json=JSON.stringify(next);
    if(raw!==json)localStorage.setItem(key,json);
    if(!localStorage.getItem(marker))localStorage.setItem(marker,"1");
    return {cost,total:balance(next)};
  });
}
function confirmTrip(place,{total,cost}) {
  return new Promise(resolve=>{
    const d=document.createElement("dialog");
    d.setAttribute("aria-label","Billet de voyage");
    d.innerHTML='<form class="stack pad" method="dialog"><h2></h2><p></p><button value="no" class="second">Retour</button></form>';
    d.querySelector("h2").textContent=place+" · "+cost+" pièces";
    d.querySelector("p").textContent="Solde : "+total+" pièces. "+(cost>total?
      "Il manque "+(cost-total)+" pièces.":"Après le trajet : "+(total-cost)+" pièces.");
    if(total>=cost)d.firstElementChild.insertAdjacentHTML("beforeend",'<button value="yes" class="primary">Prendre mon billet</button>');
    d.onclose=()=>{d.remove();resolve(d.returnValue==="yes")};
    document.body.append(d);
    d.showModal();
  });
}
window.semesterWallet={
  async request(stop,place) {
    const id=ticket(window.weekData,stop);
    const quote=await transaction(id);
    if(!quote.cost)return true;
    if(!await confirmTrip(place,quote))return false;
    const paid=await transaction(id,quote);
    window.dispatchEvent(new CustomEvent("yo-wallet",{detail:paid.total}));
    return true;
  }
};
