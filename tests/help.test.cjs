const test=require("node:test");
const assert=require("node:assert/strict");
const React=require("react");
const {MemoryRouter}=require("react-router-dom");
const {renderToStaticMarkup}=require("react-dom/server");
const {buildSync}=require("esbuild");
test("Help is public and includes prepaid prices, privacy, refund review and the approved support contact",()=>{
  const src=buildSync({entryPoints:["src/App.jsx"],bundle:true,write:false,format:"cjs",platform:"node",packages:"external",jsx:"automatic",loader:{".css":"empty"},define:{"import.meta.env.VITE_API_URL":"undefined"}}).outputFiles[0].text;
  const mod={exports:{}};
  new Function("require","module","exports",src)(require,mod,mod.exports);
  const html=renderToStaticMarkup(React.createElement(MemoryRouter,{initialEntries:["/help"]},React.createElement(mod.exports.default)));
  for(const phrase of ["₹149","₹249","₹298","₹498","mailto:sanketkolage777@gmail.com","review each refund request individually","How your data is used","Cancel future renewals","Back to sign in"]) assert.ok(html.includes(phrase),phrase);
});
