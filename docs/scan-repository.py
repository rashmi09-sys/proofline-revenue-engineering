import subprocess, json, sys, os, re, collections
SINCE="2026-08-31"
def run(cmd, cwd=None, timeout=240):
    try:
        p=subprocess.run(cmd,cwd=cwd,capture_output=True,text=True,timeout=timeout,errors="replace")
        return p.returncode,p.stdout,p.stderr
    except subprocess.TimeoutExpired:
        return 124,"","timeout"
def scan(full, company, site, base, outdir):
    d=os.path.join(base, full.replace("/","__"))
    res={"repo":full,"company":company,"website":site,"repoUrl":"https://github.com/"+full,"window_since":SINCE}
    if not os.path.isdir(d):
        rc,_,err=run(["git","clone","-q","--filter=blob:none","--no-checkout","--shallow-since="+SINCE,"https://github.com/"+full,d],timeout=300)
        if rc!=0:
            rc,_,err2=run(["git","clone","-q","--filter=blob:none","--no-checkout","--depth","1","https://github.com/"+full,d],timeout=300)
            if rc!=0:
                res["error"]=(err or err2)[-200:]; return res
            res["note"]="no commits in window; depth-1 clone"
    rc,head,_=run(["git","log","-1","--format=%H|%cI"],cwd=d)
    res["headSha"],res["lastCommit"]=(head.strip().split("|")+[""])[:2]
    rc,tree,_=run(["git","ls-tree","-r","HEAD","--name-only"],cwd=d)
    files=tree.splitlines()
    tf=[f for f in files if f.endswith(".tf") or f.endswith(".tofu")]
    res["tfFiles"]=len(tf)
    res["tfDirs"]=collections.Counter("/".join(f.split("/")[:2]) if "/" in f else "(root)" for f in tf).most_common(6)
    wf=[f for f in files if f.startswith(".github/workflows/")]
    res["workflows"]=len(wf)
    res["otherIac"]={"cdk":sum(1 for f in files if f.endswith("cdk.json")),"cloudformation":sum(1 for f in files if re.search(r"cloudformation|\.cfn\.",f,re.I)),"helm":sum(1 for f in files if f.endswith("Chart.yaml")),"pulumi":sum(1 for f in files if f.endswith("Pulumi.yaml")),"dockerfiles":sum(1 for f in files if os.path.basename(f).startswith("Dockerfile"))}
    if tf or wf:
        run(["git","sparse-checkout","set","--no-cone","*.tf","*.tofu","/.github/workflows/*"],cwd=d)
        run(["git","checkout","-q"],cwd=d,timeout=300)
    fam=collections.Counter(); prov=collections.Counter(); examples={}
    for f in tf[:3000]:
        p=os.path.join(d,f)
        try: s=open(p,errors="replace").read()
        except Exception: continue
        for m in re.finditer(r'^\s*resource\s+"(aws|google|azurerm)_([a-z0-9]+)_?([a-z0-9_]*)"',s,re.M):
            prov[m.group(1)]+=1
            if m.group(1)=="aws":
                fam[m.group(2)]+=1
                examples.setdefault(m.group(2), f)
        if re.search(r'provider\s+"aws"|hashicorp/aws',s): prov["aws_provider_decl"]+=1
    res["providers"]=dict(prov); res["awsFamilies"]=fam.most_common(14); res["awsExampleFile"]=examples
    wtf=0; waws=0
    for f in wf:
        try: s=open(os.path.join(d,f),errors="replace").read()
        except Exception: continue
        if re.search(r"terraform|tofu|terragrunt",s,re.I): wtf+=1
        if re.search(r"aws-actions/|AWS_|\baws\b",s): waws+=1
    res["workflowsTerraform"]=wtf; res["workflowsAws"]=waws
    try: shallow=set(open(os.path.join(d,".git","shallow")).read().split())
    except Exception: shallow=set()
    rc,log,_=run(["git","log","--since="+SINCE,"--format=%H|%cI|%an|%s"],cwd=d)
    allc=[l.split("|",3) for l in log.splitlines() if l.count("|")>=3 and l.split("|")[0] not in shallow]
    res["commits90d"]=len(allc); res["authors90d"]=len({c[2] for c in allc})
    rc,log,_=run(["git","log","--since="+SINCE,"--format=%H|%cI|%an|%s","--","*.tf","*.tofu"],cwd=d)
    tfc=[l.split("|",3) for l in log.splitlines() if l.count("|")>=3 and l.split("|")[0] not in shallow]
    res["tfCommits90d"]=len(tfc); res["tfAuthors90d"]=len({c[2] for c in tfc})
    items=[]
    for sha,dt,an,subj in tfc[:12]:
        m=re.search(r"\(#(\d+)\)\s*$",subj) or re.search(r"Merge pull request #(\d+)",subj)
        rc,names,_=run(["git","show","--name-only","--format=",sha,"--","*.tf","*.tofu"],cwd=d)
        fl=[n for n in names.splitlines() if n][:6]
        items.append({"sha":sha,"date":dt,"subject":subj[:160],"pr":int(m.group(1)) if m else None,"tfFiles":fl})
    res["recentTfChanges"]=items
    return res
if __name__=="__main__":
    full,company,site=sys.argv[1:4]
    r=scan(full,company,site,"/home/claude/research/clones","/home/claude/research/out")
    json.dump(r,open("/home/claude/research/out/"+full.replace("/","__")+".json","w"),indent=1)
    print(full, r.get("error","ok")[:80], r.get("tfFiles"), r.get("tfCommits90d"))
