import argparse, hashlib, json, sqlite3
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument("root",type=Path)
p.add_argument("database",type=Path)
a=p.parse_args()
if a.database.exists(): raise SystemExit("Fresh isolated candidate DB required")
files=sorted(a.root.rglob("*.jsonl"))
assert len(files)==5
db=sqlite3.connect(a.database)
try:
 db.execute("PRAGMA foreign_keys=ON")
 db.executescript("""
 CREATE TABLE destination(id TEXT PRIMARY KEY,city TEXT NOT NULL,date TEXT NOT NULL,UNIQUE(city,date));
 CREATE TABLE candidate(locale TEXT NOT NULL,normalized TEXT NOT NULL,query TEXT NOT NULL,city TEXT NOT NULL,date TEXT NOT NULL,label TEXT NOT NULL,field TEXT,destination_id TEXT NOT NULL REFERENCES destination(id),native_approved INTEGER NOT NULL CHECK(native_approved=0),production_approved INTEGER NOT NULL CHECK(production_approved=0),search_volume_verified INTEGER NOT NULL CHECK(search_volume_verified=0),PRIMARY KEY(locale,normalized),UNIQUE(locale,city,date,label));
 """)
 receipts=[]
 for f in files:
  rec=json.loads(f.with_suffix(".json").read_text())
  assert rec["city"]==f.stem and rec["nativeApproved"] is False and rec["productionApproved"] is False
  raw=f.read_bytes();assert hashlib.sha256(raw).hexdigest()==rec["rowsSha256"]
  count=0
  for line in raw.splitlines():
   r=json.loads(line)
   assert r["locale"] in ("hi","hinglish") and r["cityKey"]==f.stem and r["state"]=="EXACT_PREVIEW_NAVIGATION_CANDIDATE"
   assert r["nativeApproved"] is False and r["productionApproved"] is False and r["searchVolumeVerified"] is False
   db.execute("INSERT OR IGNORE INTO destination VALUES(?,?,?)",(r["href"],r["cityKey"],r["date"]))
   db.execute("INSERT INTO candidate VALUES(?,?,?,?,?,?,?,?,0,0,0)",(r["locale"],r["normalized"],r["query"],r["cityKey"],r["date"],r["label"],r["field"],r["href"]))
   count+=1
  assert count==rec["accepted"]
  receipts.append(rec)
 db.commit()
 counts=dict(db.execute("SELECT locale,count(*) FROM candidate GROUP BY locale"))
 assert counts=={"hi":178125,"hinglish":178125},counts
 assert sum(r["held"] for r in receipts)==1730
 assert db.execute("SELECT count(*) FROM destination").fetchone()[0]==12785
 assert db.execute("PRAGMA integrity_check").fetchone()==("ok",)
 assert db.execute("PRAGMA foreign_key_check").fetchall()==[]
 receipt={"status":"PASS_ISOLATED_SOURCE_BOUND_CANDIDATE_DB","candidateCounts":counts,"held":1730,"totalCandidateRows":sum(counts.values()),"destinations":12785,"nativeApprovals":0,"productionAdmissions":0,"searchVolumeVerified":False,"privateDatabaseModified":False}
 a.database.with_suffix(".receipt.json").write_text(json.dumps(receipt,indent=2)+"\n")
 print(json.dumps(receipt))
finally:
 db.close()
