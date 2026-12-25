import type {DatabaseSync} from 'node:sqlite'
import {mkdtempSync,realpathSync,readFileSync,writeFileSync,renameSync,rmSync,lstatSync} from 'node:fs'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'

export const fields=['goal','scope','exclusions','architecture','design','milestones','checks','summary','questions'] as const
export type Blueprint=Record<typeof fields[number],string>
export type Plan={
  project:number, revision:number, folder:string, directory:string, blueprint:Blueprint,
  documents:Record<string,string>, approved:number, started:number|null
}
export function validateBlueprint(input:Blueprint){
  const result={} as Blueprint
  for(const key of fields){
    const value=input[key]
    if(typeof value!=='string'||!value.trim()||value.length>5000)throw Error('Check '+key)
    result[key]=value.trim()
  }
  return result
}

function documents(name:string,b:Blueprint){
  return {
    'PRD.md':'# '+name+'\n\n'+b.goal+'\n\n## Scope\n'+b.scope+'\n\n## Exclusions\n'+b.exclusions+'\n\n## Acceptance\n'+b.checks,
    'Architecture.md':'# '+name+' architecture\n\n'+b.architecture+'\n\n## Open decisions\n'+b.questions,
    'Design.md':'# User journey and interface\n\n'+b.design,
    'Phases.md':'# Delivery plan\n\n'+b.milestones+'\n\n## Exit checks\n'+b.checks,
    'Rules.md':'# Project boundaries\n\nWork only in the selected folder. Request approval for changes in scope or external access. Preserve user edits.\n\n## Exclusions\n'+b.exclusions,
    'AGENTS.md':'# '+name+' handoff\n\n'+b.summary+'\n\nRead the requirements, rules, architecture, design and phases in this revision. Confirm development authorization before editing. Pause for first prototype review.'
  }
}

export class Plans{
  constructor(private db:DatabaseSync){
    db.exec(`CREATE TABLE IF NOT EXISTS plans(project INTEGER,revision INTEGER,snapshot TEXT,PRIMARY KEY(project,revision));
      CREATE TABLE IF NOT EXISTS ideas(project INTEGER,idea TEXT,PRIMARY KEY(project,idea));`)
  }
  current(project:number):Plan|null{
    const row=this.db.prepare('SELECT snapshot FROM plans WHERE project=? ORDER BY revision DESC LIMIT 1').get(project)
    return row?JSON.parse(String(row.snapshot)):null
  }
  ideas(project:number){
    return this.db.prepare('SELECT idea FROM ideas WHERE project=?').all(project).map(row=>String(row.idea))
  }
  idea(project:number,idea:string,save:boolean){
    if(!this.current(project)||typeof idea!=='string'||!idea.trim()||idea.length>1000)throw Error('Invalid idea')
    if(save)this.db.prepare('INSERT OR IGNORE INTO ideas VALUES(?,?)').run(project,idea)
    else this.db.prepare('DELETE FROM ideas WHERE project=? AND idea=?').run(project,idea)
    return this.ideas(project)
  }
  approve(scope:number,revision:number,name:string,folder:string,input:Blueprint,idea?:string){
    const blueprint=validateBlueprint(input)
    if(typeof name!=='string'||!name.trim()||name.length>60)throw Error('Invalid project')
    if(!folder||realpathSync.native(folder)!==folder)throw Error('Select folder again')
    let temporary=''
    this.db.exec('BEGIN IMMEDIATE')
    try{
      const project=scope===1?Number(this.db.prepare("INSERT INTO chats(name,draft) VALUES(?, '')").run(name.trim()).lastInsertRowid):scope
      const previous=this.current(project)
      if((previous?.revision??0)!==revision||previous&&previous.folder!==folder)throw Error('Stale plan')
      const stored=this.db.prepare('SELECT name FROM chats WHERE id=?').get(project)
      if(!stored||stored.name!==name.trim())throw Error('Project mismatch')
      const directory=join(folder,'Jarvis-plan-v'+(revision+1)+'-'+randomUUID())
      const plan:Plan={project,folder,directory,revision:revision+1,blueprint,documents:documents(name.trim(),blueprint),approved:Date.now(),started:null}
      temporary=mkdtempSync(join(folder,'.jarvis-draft-'))
      for(const [file,content] of Object.entries(plan.documents))writeFileSync(join(temporary,file),content,{flag:'wx'})
      this.db.prepare('INSERT INTO plans VALUES(?,?,?)').run(project,plan.revision,JSON.stringify(plan))
      this.db.prepare("INSERT INTO messages(scope,role,content,time) VALUES(?,'assistant',?,?)")
        .run(project,'Approved plan v'+plan.revision+'\n'+Object.values(blueprint).join('\n\n'),plan.approved)
      this.db.exec('INSERT INTO lookup(rowid,content,scope) SELECT id,content,scope FROM messages WHERE id=last_insert_rowid()')
      if(idea)this.idea(project,idea,false)
      renameSync(temporary,directory)
      temporary=directory
      this.db.exec('COMMIT')
      return plan
    }catch(error){
      this.db.exec('ROLLBACK')
      if(temporary)rmSync(temporary,{recursive:true,force:true})
      throw error
    }
  }
  private verified(project:number,revision:number){
    const plan=this.current(project)
    if(!plan||plan.revision!==revision||realpathSync.native(plan.directory)!==plan.directory)throw Error('Review current revision')
    for(const [file,content] of Object.entries(plan.documents)){
      const path=join(plan.directory,file)
      if(!lstatSync(path).isFile()||readFileSync(path,'utf8')!==content)throw Error('Document changed')
    }
    return plan
  }
  start(project:number,revision:number){
    const plan=this.verified(project,revision)
    if(!plan.started){
      plan.started=Date.now()
      const update=this.db.prepare('UPDATE plans SET snapshot=? WHERE project=? AND revision=? AND revision=(SELECT max(revision) FROM plans WHERE project=?)')
      if(!update.run(JSON.stringify(plan),project,revision,project).changes)throw Error('Revision changed')
    }
    return plan
  }
  requireDevelopment(project:number,revision:number){
    const plan=this.verified(project,revision)
    if(!plan.started)throw Error('Development requires separate approval')
    return plan
  }
}
