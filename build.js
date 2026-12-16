const fs = require("node:fs");
const path = require("node:path");

const {SUPABASE_URL, SUPABASE_ANON_KEY} = process.env;
if (Boolean(SUPABASE_URL) !== Boolean(SUPABASE_ANON_KEY)) {
  throw new Error("Configure both the Supabase URL and public key.");
}
if (SUPABASE_ANON_KEY) {
  const payload = SUPABASE_ANON_KEY.split(".")[1];
  let role;
  try { role = JSON.parse(Buffer.from(payload || "", "base64url")).role; } catch {}
  if (SUPABASE_ANON_KEY.startsWith("sb_secret_") || role === "service_role") {
    throw new Error("A Supabase secret or service role key must never be published.");
  }
}
const output = path.join(__dirname,"dist");
fs.rmSync(output,{recursive:true,force:true});
fs.mkdirSync(output);
for (const name of ["index.html","css","js","assets"]) {
  fs.cpSync(path.join(__dirname,name),path.join(output,name),{
    recursive:true,
    filter:source=>!["env.js","env.example.js"].includes(path.basename(source))
  });
}
const config = SUPABASE_URL ? {SUPABASE_URL,SUPABASE_ANON_KEY} : {};
fs.writeFileSync(path.join(output,"js","env.js"),"window.__MGH_ENV__="+JSON.stringify(config)+";\n");
