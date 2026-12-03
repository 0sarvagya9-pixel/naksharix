// Narrow build-time compatibility patch for the locked Expo CLI 54.0.27.
// The tar 8 promise/input API replaces the old writable extractor. Keep the
// actual secure dependency; do not downgrade tar or bypass npm audit.
"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const fsp=require("node:fs/promises");
const path=require("node:path");
const os=require("node:os");
const crypto=require("node:crypto");
const {createRequire}=require("node:module");
const {Readable}=require("node:stream");
const root=path.resolve(__dirname,"..");
const local=createRequire(path.join(root,"package.json"));
const expoRequire=createRequire(local.resolve("expo/package.json"));
const cliPackage=expoRequire.resolve("@expo/cli/package.json");
const cli=JSON.parse(fs.readFileSync(cliPackage,"utf8"));
assert.equal(cli.version,"54.0.27","Reassess upstream compatibility when Expo CLI changes");
const cliRoot=path.dirname(cliPackage);
const npmFile=path.join(cliRoot,"build/src/utils/npm.js");
const cliRequire=createRequire(npmFile);
const tar=cliRequire("tar");
const lock=JSON.parse(fs.readFileSync(path.join(root,"package-lock.json"),"utf8"));
assert.match(lock.packages["node_modules/tar"].version,/^8\./);
assert.equal(typeof tar.extract,"function");
const marker="NAKSHARIX_EXPO_TAR8_INPUT_API";
const ts=local("typescript");
function patch(source){
 if(source.includes(marker))return source;
 const ast=ts.createSourceFile(npmFile,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
 assert.equal(ast.parseDiagnostics.length,0);
 const matches=[];
 function visit(node){
  if(ts.isFunctionDeclaration(node)&&node.name?.text==="extractNpmTarballAsync"&&node.body)matches.push(node);
  ts.forEachChild(node,visit);
 }
 visit(ast);
 assert.equal(matches.length,1,"Expected exactly one upstream tar extractor");
 const target=matches[0];
 assert.deepEqual(target.parameters.map(p=>p.name.getText(ast)),["stream","props"]);
 const old=target.body.getText(ast);
 for(const token of ["transformStream","pipeline","onentry","createEntryResolver","checksumAlgorithm","hash.digest"]){
  assert.ok(old.includes(token),"Unrecognized upstream extraction implementation: "+token);
 }
 // The old hash observes the compressed input, not the extracted file bodies.
 // Preserve the original filter, strip, fileList and Expo's template renames.
 const replacement=`{
    /* NAKSHARIX_EXPO_TAR8_INPUT_API */
    const { cwd, strip, name, fileList = [], filter } = props;
    await require("./dir").ensureDirectoryAsync(cwd);
    const hash = require("node:crypto").createHash(props.checksumAlgorithm ?? "md5");
    async function* input() {
        for await (const chunk of stream) {
            hash.update(chunk);
            yield chunk;
        }
    }
    await require("tar").extract({
        input: input(), cwd, filter,
        onEntry: require("./createFileTransform").createEntryResolver(name),
        strip: strip ?? 1,
        preservePaths: false
    }, fileList);
    return hash.digest("hex");
 }`;
 return source.slice(0,target.body.getStart(ast))+replacement+source.slice(target.body.end);
}
(async()=>{
 const original=fs.readFileSync(npmFile,"utf8");
 const changed=patch(original);
 assert.equal(patch(changed),changed,"Patch is idempotent");
 const parsed=ts.createSourceFile(npmFile,changed,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
 assert.equal(parsed.parseDiagnostics.length,0);
 if(changed!==original)fs.writeFileSync(npmFile,changed,"utf8");
 const dir=await fsp.mkdtemp(path.join(os.tmpdir(),"naksharix-expo-tar8-"));
 try{
  // Real npm-style archive; no external requests or production credentials.
  const src=path.join(dir,"src"),dst=path.join(dir,"dst"),dst2=path.join(dir,"dst2"),archive=path.join(dir,"fixture.tgz");
  await fsp.mkdir(path.join(src,"package","android","helloworld"),{recursive:true});
  await fsp.mkdir(dst,{recursive:true});await fsp.mkdir(dst2,{recursive:true});
  await fsp.writeFile(path.join(src,"package","gitignore"),"node_modules\n");
  await fsp.writeFile(path.join(src,"package","android","helloworld","fixture.txt"),"fixture payload");
  await fsp.writeFile(path.join(src,"package","excluded.txt"),"excluded");
  await tar.create({cwd:src,file:archive,gzip:true},["package"]);
  const input=await fsp.readFile(archive);
  const extract=cliRequire(npmFile).extractNpmTarballAsync;
  const hash=await extract(Readable.from([input.subarray(0,73),input.subarray(73)]),{cwd:dst,name:"Naksharix",checksumAlgorithm:"sha256",filter:p=>!p.endsWith("excluded.txt")});
  assert.equal(hash,crypto.createHash("sha256").update(input).digest("hex"));
  assert.equal(await fsp.readFile(path.join(dst,".gitignore"),"utf8"),"node_modules\n");
  assert.equal(await fsp.readFile(path.join(dst,"android","naksharix","fixture.txt"),"utf8"),"fixture payload");
  assert.equal(fs.existsSync(path.join(dst,"excluded.txt")),false);
  const second=await extract(Readable.from([input]),{cwd:dst2,fileList:["package/gitignore"],strip:1});
  assert.equal(second,crypto.createHash("md5").update(input).digest("hex"));
  assert.equal(await fsp.readFile(path.join(dst2,".gitignore"),"utf8"),"node_modules\n");
  assert.equal(fs.existsSync(path.join(dst2,"android")),false);
  console.log("EXPO_TAR8_COMPAT_PASS actual extractor; SHA256/MD5, streaming, strip, rename, filter and selection");
 }catch(error){
  if(changed!==original)fs.writeFileSync(npmFile,original,"utf8");
  throw error;
 }finally{await fsp.rm(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
