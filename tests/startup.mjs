import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import electron from 'electron'

test('Sign-in link preservation, shortcut callbacks, tray reopen and quit',()=>{
  mkdirSync('.test-run',{recursive:true})
  const profile=mkdtempSync(resolve('.test-run','startup-'))
  const file=join(profile,'shortcut.cjs')
  buildSync({stdin:{contents:`
    import {startup,presence} from './desktop/presence'
    import {app,shell,globalShortcut,BrowserWindow,Menu} from 'electron'
    import assert from 'node:assert/strict'
    import {join} from 'node:path'
    import {readFileSync} from 'node:fs'
    app.whenReady().then(()=>{
      const file=join(__dirname,'MyJarvis.lnk')
      const original=join(process.env.LOCALAPPDATA,'Programs','MyJarvis','MyJarvis.exe')
      assert.ok(shell.writeShortcutLink(file,'create',{target:original}))
      const bytes=readFileSync(file)
      const login=startup(file,process.execPath)
      assert.equal(login.enabled(),false)
      login.toggle()
      assert.equal(login.enabled(),true)
      assert.equal(shell.readShortcutLink(file).args,'--tray')
      login.toggle()
      assert.deepEqual(readFileSync(file),bytes)
      assert.ok(shell.writeShortcutLink(file,'update',{args:'--other'}))
      assert.throws(()=>login.toggle())
      assert.equal(shell.readShortcutLink(file).args,'--other')
      const win=new BrowserWindow({show:false})
      process.argv.push('--tray')
      let shortcut,menu
      globalShortcut.register=(key,callback)=>{
        assert.equal(key,'Control+Alt+J')
        shortcut=callback
        return true
      }
      globalShortcut.unregister=()=>{}
      const build=Menu.buildFromTemplate.bind(Menu)
      Menu.buildFromTemplate=template=>{menu=template;return build(template)}
      presence(win,()=>{},()=>{})
      assert.equal(win.isVisible(),false)
      shortcut()
      assert.equal(win.isAlwaysOnTop(),true)
      assert.equal(win.isVisible(),true)
      shortcut()
      assert.equal(win.isVisible(),false)
      menu.find(item=>item.label==='Open MyJarvis').click()
      assert.equal(win.isVisible(),true)
      assert.equal(win.isAlwaysOnTop(),false)
      menu.find(item=>item.label==='Quit MyJarvis').click()
    }).catch(error=>{console.error(error);app.exit(1)})
  `,resolveDir:process.cwd()},bundle:true,platform:'node',external:['electron'],outfile:file})
  const result=execFileSync(electron,['--user-data-dir='+profile,file],{timeout:20000})
  assert.ok(result)
})
