import { DatabaseSync } from 'node:sqlite'
import type {Message,State} from '../desktop/preload'

export class Chat {
  private db:DatabaseSync
  constructor(path:string) {
    this.db = new DatabaseSync(path)
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, role TEXT, content TEXT, time INTEGER);
      CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY, draft TEXT, muted INTEGER);
      INSERT OR IGNORE INTO settings VALUES (1,'',0);
    `)
  }
  load():State {
    const {draft,muted}=this.db.prepare('SELECT draft,muted FROM settings WHERE id=1').get()!
    return {draft:String(draft),muted:Boolean(muted),
      messages:this.db.prepare('SELECT role,content,time FROM messages ORDER BY id').all() as Message[]}
  }
  save(text:string) {
    this.db.prepare('UPDATE settings SET draft=? WHERE id=1').run(text)
  }
  mute(value:boolean) {
    this.db.prepare('UPDATE settings SET muted=? WHERE id=1').run(Number(value))
  }
  complete(question:string,answer:string) {
    this.db.exec('BEGIN')
    try {
      const insert=this.db.prepare('INSERT INTO messages(role,content,time) VALUES(?,?,?)')
      insert.run('user',question,Date.now())
      insert.run('assistant',answer,Date.now())
      this.db.prepare("UPDATE settings SET draft='' WHERE draft=?").run(question)
      this.db.exec('COMMIT')
    } catch(error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }
}
