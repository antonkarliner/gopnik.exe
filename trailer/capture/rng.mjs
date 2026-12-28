// The game rolls dice with Math.random(); we hand it a seeded one so a take can be repeated exactly.
export const SEEDED = `(seed)=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}`;
export const seeded = (0, eval)(SEEDED);
