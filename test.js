"use strict";
// Runs the logic part of json2csv.html (everything before the page code) in Node.
// t(name, json, pattern, expected CSV) checks conversion; "|" stands for a line break.
// d(name, json, highlighted text or null, expected CSV) detects a pattern, then converts with it.
const fs = require("fs"), path = require("path");
const h = fs.readFileSync(path.join(__dirname, "json2csv.html"), "utf8");
const src=h.match(/<script>([\s\S]*)<\/script>/)[1].split("/* ---------- page")[0];
const {convert,toCsv,parseJson,detect,pick}=new Function(src+";return {convert,toCsv,parseJson,detect,pick}")();
let bad=0;
const t=(n,j,p,exp)=>{let g;try{const r=convert(parseJson(j),parseJson(p));g=toCsv(r,";",true).replace(/\r\n/g,"|")+(r.overwritten.length?" !"+r.overwritten:"")}catch(e){g="ERR "+e.message}
 const ok=exp instanceof RegExp?exp.test(g):g===exp; if(!ok)bad++; console.log(ok?"ok  ":"FAIL",n,ok?"":g+"\n  want "+exp)};
const ta=id=>h.match(new RegExp(`id="${id}" spellcheck="false">([\\s\\S]*?)</textarea>`))[1];
t("sample",ta("json"),ta("pattern"),'Company;Team;Name;Mail;Tags|Acme;soc;Ann;ann@acme.test;"[""l1"",""l2""]"|Acme;soc;Bob;bob@home.test;[]|Acme;blue;"Cy; Jr.";cy@acme.test;');
t("? glob",'{"a1":1,"a22":2,"b1":3}','{"a?":"A"}',"A|1");
t("wild rows",'{"a1":1,"a22":2}','{"a*":"A"}',"A|1|2");
t("** depth",'{"id":1,"c":[{"id":2,"d":{"id":3}}]}','{"**":{"id":"ID"}}',"ID|1|2|3");
t("** root array",'[{"id":1},{"x":{"id":2}}]','{"**":{"id":"ID"}}',"ID|1|2");
t("** leaf",'{"a":1,"b":[2,{"c":3}]}','{"**":"V"}',"V|1|2|3");
t("** key/value",'{"a":1,"b":{"c":3}}','{"**":{"$key":"K","$value":"V"}}',"K;V|a;1|c;3");
t("** index",'{"p":[[1,2],[3,4]]}','{"p":{"[*]":{"[0]":"X","[1]":"Y"}}}',"X;Y|1;2|3;4");
t("** index root",'[5,6]','{"**":{"[0]":"X"}}',"X|5");
t("** + parent",'{"d":"D","k":[{"n":1},{"n":2}]}','{"d":"Dep","**":{"n":"N"}}',"Dep;N|D;1|D;2");
t("dynamic cols",'[{"a":1,"b":2},{"b":3,"c":4}]','{"*":"x_*"}',"x_a;x_b;x_c|1;2;|;3;4");
t("array rows",'{"n":1,"t":["a","b"]}','{"n":"N","t":["T"]}',"N;T|1;a|1;b");
t("key value",'{"p":{"EUR":1,"USD":2}}','{"p":{"*":{"$key":"C","$value":"P"}}}',"C;P|EUR;1|USD;2");
t("no spurious",'{"m":"x","a":{"n":1}}','{"*":{"$key":"K","n":"N"}}',"K;N|a;1");
t("conflict",'{"a":1,"b":2}','{"a":"X","b":"X"}',"X|1 !X");
t("fallback",'[{"a":1},{"b":2}]','{"a":"X","b":"X"}',"X|1|2");
t("missing col",'[{"a":1}]','{"a":"A","z":"Z"}',"A;Z|1;");
t("escape",'{"a*b":1,"axb":2,"$key":3,"[0]":4,"a.b":5}','{"a\\\\*b":"A","\\\\$key":"K","\\\\[0]":"I","a.b":"D"}',"A;K;I;D|1;3;4;5");
t("bigint",'{"id":12345678901234567890}','{"id":"I"}',"I|12345678901234567890");
t("proto",'{"__proto__":1}','{"*":"*"}',"__proto__|1");
t("types",'[{"a":null},{"a":false},{"a":0},{"a":"q\\"\\nz"}]','{"a":"A"}','A||false|0|"q""\nz"');
t("bad pattern",'{}','{"a":{"b":1}}',/^ERR Pattern \/a\/b/);
const big=JSON.stringify({x:Array(1100).fill(1),y:Array(1100).fill(1)});
t("cap",big,'{"x":["X"],"y":["Y"]}',/^ERR More than/);
console.log("--- detect");
const d=(n,j,hl,exp)=>{let g,p;try{let part;if(hl){const s=j.indexOf(hl);if(s<0)throw Error("hl");part=pick(j,s,s+hl.length)}
 const r=detect(parseJson(j),part);p=JSON.stringify(r.pattern);const c=convert(parseJson(j),JSON.parse(p));g=toCsv(c,";",true).replace(/\r\n/g,"|")+(c.overwritten.length?" !":"")+(r.skipped.length?" skip:"+r.skipped:"")}catch(e){g="ERR "+e.stack}
 const ok=g===exp;if(!ok)bad++;console.log(ok?"ok  ":"FAIL",n,p,ok?"":"\n  got  "+g+"\n  want "+exp)};
const S=ta("json");
d("sample",S,null,'company;teams.key;name;mail_work;tags;mail_home|Acme;soc;Ann;ann@acme.test;"[""l1"",""l2""]";|Acme;soc;Bob;;[];bob@home.test|Acme;blue;"Cy; Jr.";cy@acme.test;;');
d("hl two fields",S,'"name": "Ann", "mail_wo','teams.key;name;mail_work|soc;Ann;ann@acme.test|soc;Bob;|blue;"Cy; Jr.";cy@acme.test');
d("hl value only",S,'Ann','teams.key;name|soc;Ann|soc;Bob|blue;"Cy; Jr."');
d("hl key soc",S,'"soc"','teams.key;name;mail_work;tags;mail_home|soc;Ann;ann@acme.test;"[""l1"",""l2""]";|soc;Bob;;[];bob@home.test|blue;"Cy; Jr.";cy@acme.test;;');
d("hl tags only",S,'"l1", "l2"','teams.key;tags|soc;l1|soc;l2');
const O='{"orders":[{"id":1,"customer":{"id":7},"items":[{"id":"a"},{"id":"b"}],"notes":["x"]},{"id":2,"customer":{"id":8},"items":[{"id":"c"}]}],"meta":{"v":1}}';
d("orders",O,null,'orders.id;customer.id;items.id;notes|1;7;a;"[""x""]"|1;7;b;"[""x""]"|2;8;c; skip:meta');
d("hl order hdr",O,'"id":1,"customer":{"id":7}','orders.id;customer.id|1;7|2;8');
d("es hits",'{"took":3,"_shards":{"total":1},"hits":{"total":{"value":2},"hits":[{"_id":"a","_source":{"host":{"name":"h1"},"user":{"name":"u1"}}},{"_id":"b","_source":{"host":{"name":"h2"}}}]}}',null,'took;_id;host.name;user.name|3;a;h1;u1|3;b;h2; skip:_shards,hits/total');
d("esql",'{"columns":[{"name":"a","type":"x"}],"values":[[1,2],[3,4]]}',null,'col_0;col_1|1;2|3;4 skip:columns');
d("matrix",'[[1,2],[3,4]]',null,'col_0;col_1|1;2|3;4');
d("scalars",'[1,2]',null,'value|1|2');
d("list field",'{"t":[1,2]}',null,'t|1|2');
d("single el",'{"s":"ok","data":[{"id":1}]}',null,'s;id|ok;1');
d("flat obj",'{"a":1,"b":{"c":2}}',null,'a;c|1;2');
d("fixed subobjs",'[{"from":{"id":1},"to":{"id":2}},{"from":{"id":3},"to":{"id":4}}]',null,'from.id;to.id|1;2|3;4');
d("nested maps",'{"eu":{"prod":{"n":1},"dev":{"n":2}},"us":{"prod":{"n":3},"dev":{"n":4}}}',null,'key;key_2;n|eu;prod;1|eu;dev;2|us;prod;3|us;dev;4');
d("special keys",'[{"a*":1,"$key":2,"[0]":3,"q?":4,"":5,"\\\\b":6,"__proto__":7}]',null,'a_;$key;[0];q?;value;\\b;__proto__|1;2;3;4;5;6;7');
d("mixed",'[{"a":1},{"a":{"b":2}},{"a":null}]',null,'a|1|"{""b"":2}"|');
d("hl escaped str",'{"x":"q\\"},{","l":[{"y":1},{"y":2}]}','"y":2','y|1|2');

d("map in list",'[{"o":1,"t":{"x":{"n":1},"y":{"n":2}}},{"o":2,"t":{"z":{"n":3}}},{"o":3,"t":{"w":{"n":4}}}]',null,'o;t.key;n|1;x;1|1;y;2|2;z;3|3;w;4');
console.log(bad ? `${bad} failed` : "all passed");
process.exitCode = bad ? 1 : 0;
