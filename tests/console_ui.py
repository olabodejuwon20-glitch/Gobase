"""Run the console against synthetic Supabase fixtures on a local Next.js build."""
import time
from playwright.sync_api import sync_playwright
import os
base=os.environ.get('GOBASE_TEST_URL','http://localhost:3181').rstrip('/')
assert base.startswith(('http://localhost:', 'http://127.0.0.1:'))
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or (None if os.getenv("CI") else "/usr/bin/chromium"),args=['--no-sandbox'])
 p=b.new_page(viewport=dict(width=1440,height=960));p.set_default_timeout(3500)
 errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
 def intercept(r):
  url=r.request.url
  if url.startswith(base+'/'):return r.continue_()
  if 'supabase.co' not in url:return r.abort()
  d={'access_token':'local-test','refresh_token':'local-test','expires_in':3600,'expires_at':int(time.time())+3600,'token_type':'bearer','user':{'id':'123','email':'test@example.test'}}
  if 'founder_snapshot' in url:d=dict(users=1284,workspaces=326,websites=742,week=[3,6,4,8,5,9,7],pending=12,reviews=2,at='2026-12-21T09:45:00Z',directories={'Users':[dict(account=n,status='Confirmed',joined='2026-12-21T09:45:00Z') for n in ['Ada Bello','Kemi Cole','Sam Lee','Maya Okafor']]})
  if 'console_operations' in url:
   d=dict(tickets=1,urgent=1,resolved=0,directories={'Support':[dict(ticket='123',subject='Website sync',status='Open',priority='High',updated='Today',_id='123')],'Workspaces':[dict(name='Studio',owner='test',_id='555')],'Feature controls':[dict(name='Morning briefing',status='Paused')],'Recovery':[dict(created="Today",workspaces=5,websites=7,rehearsal='Not tested',_id='333')]})
  if 'support_inbox' in url:
   d=[dict(by='Requester',at='2026-12-21T09:45:00Z',text='Help me connect my website.')] if r.request.post_data_json and r.request.post_data_json.get('ticket') else dict(staff=True,tickets=[dict(id='123',status='Open',priority='High',subject='Website sync')])
  if 'console_task' in url:
   cmd=r.request.post_data_json["command"]
   d=dict(history=[] if cmd=="list" else [dict(id="demo",task="report",created="2026-12-21T09:45:00Z",expires="2026-12-21T09:47:00Z",status="Completed" if cmd=="approve" else "Awaiting approval")],queue=[])
  r.fulfill(json=d)
 p.route('**/*',intercept)
 def shot(n):
  p.wait_for_timeout(250);print(n,p.evaluate('document.body.scrollWidth'));p.screenshot(path='/tmp/'+n+'.png')
 p.goto(base+'/console')
 p.locator('[name=email]').fill('test@example.test');p.locator('[name=password]').fill('DemoInput');shot('signin');p.get_by_text('Continue',exact=True).click()
 p.get_by_text('Platform overview',exact=True).wait_for();shot('dashboard')
 for width in [1440,390,360]:
  p.set_viewport_size(dict(width=width,height=960))
  def nav(label):
   if width<1000:p.get_by_text("Menu",exact=True).click()
   p.locator('button:has(em)').filter(has_text=label).first.click()
   p.wait_for_timeout(60)
   assert p.evaluate('document.body.scrollWidth')<=width,(label,width)
  for label in ['Overview','Users','Workspaces','Websites','Integrations','Email delivery','Platform health','Feature controls','Support','Staff access','Audit log','Recovery','Settings','My account']:
   nav(label)
   if label in ['Support','Recovery','Workspaces','Users','Feature controls']:
    p.get_by_text("View →",exact=True).first.click()
    p.wait_for_timeout(150)
    assert p.evaluate('document.body.scrollWidth')<=width,(label,width)
    if label in ['Support','Recovery']:shot(label+str(width))
    if label=='Recovery':
     p.get_by_text('Rehearse restore',exact=True).click()
     p.get_by_text('Cancel',exact=True).click()
  if width<1000:p.get_by_text("✦ AI",exact=True).first.click()
  else:p.get_by_text("Admin AI",exact=False).last.click()
  p.get_by_text("Open command centre",exact=True).click()
  for label in ['Command centre','Conversations','Platform report','Alerts','Task progress','Schedules','Activity log','Knowledge & memory','AI permissions']:
   nav(label)
   if label=="Schedules":shot("schedule"+str(width))
  p.get_by_text('← Overview',exact=True).last.click()
  print(width,"navigation OK")
 assert not errors,errors

 p.goto(base+'/support')
 p.get_by_label("Subject",exact=True).fill("Website sync")
 p.locator('textarea').fill("Help me connect a site.")
 p.get_by_text('Open ticket', exact=True).click()
 p.get_by_text("Website sync · Open →",exact=True).click()
 p.get_by_text("Help me connect my website.",exact=True).wait_for()
 assert not errors,errors
 print("Ticket form and conversation OK")
