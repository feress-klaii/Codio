const acorn = require("acorn");
const source = require("fs").readFileSync(0,"utf8");
let loops=false, conditions=false, functions=false, recursion=false;
function visit(n, name) {
  if (!n || typeof n !== "object") return;
  if (/^(For|While|DoWhile)/.test(n.type)) loops=true;
  if (["IfStatement","ConditionalExpression","SwitchStatement","LogicalExpression"].includes(n.type)
      || ["==","===","!=","!==","<",">","<=",">="].includes(n.operator)) conditions=true;
  if (n.type==="VariableDeclarator" && ["ArrowFunctionExpression","FunctionExpression"].includes(n.init?.type)) name=n.id.name;
  if (["FunctionDeclaration","FunctionExpression","ArrowFunctionExpression"].includes(n.type)) {
    name=n.id?.name || name;
    if (n.body.type!=="BlockStatement" || n.body.body.some(s=>s.type==="ReturnStatement")) functions=true;
  }
  if(n.type==="CallExpression" && name && name===n.callee.name) recursion=true;
  for (const v of Object.values(n)) visit(v,name);
}
try {
  visit(acorn.parse(source,{ecmaVersion:2024}));
  console.log(JSON.stringify({loops,conditions,functions,recursion}));
} catch(e) {
  console.log(JSON.stringify({error:e.message,line:e.loc?.line}));
}

