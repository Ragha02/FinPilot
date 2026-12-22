import { bundle } from "../../server/bundle.js";
export const dynamic = "force-dynamic";
export function GET(req) {
  const { source, version } = bundle();
  const headers = {
    "Cache-Control": "no-store",
    "Content-Type": "application/javascript;charset=utf-8",
  };
  if (new URL(req.url).searchParams.has("version"))
    return new Response(version, { headers });
  return new Response(
    source +
      '\n;setInterval(async()=>{if(document.hidden||modal.open||document.querySelector("textarea:focus,input:focus"))return;try{const r=await fetch("/client.js?version",{cache:"no-store"});if(r.ok&&await r.text()!=="' +
      version +
      '")location.reload()}catch{}},8000)',
    { headers },
  );
}
