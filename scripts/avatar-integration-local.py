from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright, expect
import io
import os
import json
import sys
import re

sys.stdout.reconfigure(encoding='utf-8')

BASE = os.environ.get('BASE', 'http://localhost:4182')
OUT = Path(os.environ.get('OUT') or Path(__file__).resolve().parent.parent / 'docs/avatares/integracao')
OUT.mkdir(parents=True, exist_ok=True)
MOBILE = dict(viewport={'width':360,'height':800}, is_mobile=True, has_touch=True, device_scale_factor=1)

def tid(page, value):
    return page.get_by_test_id(value)

def click(page, value, timeout=6000):
    tid(page, value).click(timeout=timeout)

def ready(locator):
    expect(locator).to_be_visible(timeout=15000)
    locator.evaluate("""async e => {
      const imgs=[...e.querySelectorAll('img')].filter(i=>i.src.includes('/avatars/'));
      await Promise.allSettled(imgs.map(i=>i.decode()));
    }""")

def shot(scope,name):
    if 'screenshot' not in dir(scope):
        raise ValueError('sem captura')
    scope.wait_for_timeout(900)
    scope.screenshot(path=str(OUT / (name + '.png')))

def assert_mark(scope, id=None, format='animated'):
    image = scope.locator(f'[data-avatar-format="{format}"] img').first
    expect(image).to_be_visible(timeout=8000)
    ready(scope)
    details = image.evaluate("""i => ({
        src: new URL(i.currentSrc).pathname,
        width:i.naturalWidth, radius:getComputedStyle(i.parentElement).borderRadius
    })""")
    assert details['radius']=='50%' and details['width']>0, details
    if id:
        assert '/' + id + '.' in details['src'], details

def join_pair(chrome, mode):
    tv = chrome.new_page(viewport={'width':1280,'height':720})
    a, b = chrome.new_page(**MOBILE), chrome.new_page(**MOBILE)
    tv.goto(BASE, wait_until='domcontentloaded')
    click(tv,'mode-select-card-host',15000)
    code=tid(tv,'mode-select-room-code').inner_text().lstrip('#')
    tid(tv,'mode-select-qr-container').wait_for()
    a.goto(BASE+'/?join='+code+'&role=client',wait_until='domcontentloaded')
    tid(a,'mobile-join-name-input').fill('Ana Teste')
    if mode == 'full':
        assert_mark(tid(a,'mobile-join-who-card'))
        shot(a,'01-entrada-360')
        click(a,'mobile-join-avatar-btn')
        grid=tid(a,'avatar-sheet-picker-grid')
        expect(grid.locator('img').first).to_be_visible()
        if not tid(a,'avatar-sheet-picker-option-chico-moedas').count():
            a.get_by_role('button', name='Bancada', exact=True).click()
        assert_mark(grid)
        shot(a,'02-gaveta-360')
        click(a,'avatar-sheet-picker-option-chico-moedas')
        click(a,'avatar-sheet-done-btn')
        assert_mark(tid(a,'mobile-join-who-card'),'chico-moedas')
        assert a.evaluate('document.documentElement.scrollWidth')==360
        anim=tid(a,'mobile-join-avatar-btn')
        box=anim.bounding_box()
        clip={k:round(v) for k,v in box.items()}
        frames=[]
        for _ in range(25):
            frames.append(Image.open(io.BytesIO(a.screenshot(clip=clip))).convert('RGB'))
            a.wait_for_timeout(45)
        assert len({i.tobytes() for i in frames}) > 12
        frames[0].save(OUT/'chico-animado.gif',save_all=True,append_images=frames[1:],duration=95,loop=0)
    click(a,'mobile-join-submit-btn')
    expect(tid(a,'mobile-controller-avatar-btn')).to_be_visible(timeout=15000)
    b.goto(BASE,wait_until='domcontentloaded')
    click(b,'dock-qr-btn',12000)
    tid(b,'join-room-code-input').fill(code)
    tid(b,'join-room-name-input').fill('Bia Teste')
    click(b,'join-room-submit-btn')
    expect(tid(b,'mobile-controller-avatar-btn')).to_be_visible(timeout=15000)
    cards=tv.locator('[data-testid^="mode-select-player-card-"]')
    expect(cards).to_have_count(2,timeout=15000)
    assert len(set(cards.locator('[data-avatar-id]').evaluate_all('es=>es.map(e=>e.dataset.avatarId)')))==2
    print('QR/link e código, duas vagas e avatares distintos',flush=True)
    if mode == 'full':
        assert_mark(tid(a,'mobile-controller-topbar'),'chico-moedas')
        shot(a,'03-controle-360')
        click(b,'mobile-controller-avatar-btn')
        if not tid(b,'avatar-sheet-picker-option-caze').count():
            b.get_by_role('button',name='Bancada',exact=True).click()
        click(b,'avatar-sheet-picker-option-caze')
        click(b,'avatar-sheet-done-btn')
        expect(cards.nth(1).locator('[data-avatar-id="caze"]')).to_be_visible(timeout=12000)
        toast=tv.get_by_text('Bia Teste virou Cazé')
        expect(toast).to_be_visible(timeout=5000)
        shot(tv,'04-lobby-tv-troca')
        b.emulate_media(reduced_motion='reduce')
        assert_mark(tid(b,'mobile-controller-topbar'),'caze','static')
        expect(b.locator('[data-avatar-format="animated"]')).to_have_count(0)
        b.emulate_media(reduced_motion='no-preference')
        print('360 px, gaveta, GIF, SET_AVATAR, aviso TV, movimento reduzido',flush=True)
    click(tv,'advance-to-lobby-btn')
    return tv,a,b

def game_setup(tv, game):
    if game == 'desembola':
        click(tv,'lobby-page-dot-2')
    click(tv,'lobby-game-card-'+game)
    expect(tid(tv,'step2-configure-game')).to_be_visible(timeout=12000)
    if game=='limite':
        click(tv,'rounds-btn-3')
    else:
        click(tv,'des-setup-rounds-1')
    team=tid(tv,'step2-proceed-to-teams-btn')
    if team.count() and team.is_visible():
        team.click()
    elif tid(tv,'setup-start-direct-btn').count() and tid(tv,'setup-start-direct-btn').is_visible():
        click(tv,'setup-start-direct-btn')
    else:
        click(tv,'setup-stage-teams-tab')
    start=tid(tv,'teams-start-game-btn')
    if start.count() and start.is_visible():
        start.click()
    print('jogo iniciado',game,flush=True)

def finish_desembola(tv,a,b):
    screen=tid(tv,'screen-desembola')
    expect(screen).to_have_attribute('data-phase','playing',timeout=15000)
    assert_mark(screen)
    shot(tv,'05-desembola-rodada-tv')
    click(tv,'des-end-round')
    click(tv,'des-confirm-confirm')
    judge=tid(tv,'des-end-judging')
    if judge.count() and judge.is_visible():
        judge.click()
    expect(tid(tv,'des-placar')).to_be_visible(timeout=8000)
    if tid(tv,'des-skip').count() and tid(tv,'des-skip').is_visible():
        click(tv,'des-skip')
    assert_mark(tid(tv,'des-placar'))
    tv.wait_for_timeout(2500)
    shot(tv,'06-desembola-placar-tv')
    click(tv,'des-next-round')
    expect(tid(tv,'gameover-screen')).to_be_visible(timeout=11000)
    assert_mark(tid(tv,'gameover-screen'))
    shot(tv,'07-desembola-final-tv')
    print('Desembola terminou pelo fluxo normal',flush=True)

def finish_limite(tv,a,b):
    screen=tid(tv,'limite-main-stage-container')
    expect(screen).to_be_visible(timeout=15000)
    digital=tid(tv,'limite-mode-digital-btn')
    if digital.count() and digital.is_visible() and digital.is_enabled():
        digital.click()
    assert_mark(screen)
    shot(tv,'08-limite-rodada-tv')
    for round_number in range(3):
        for player, number in ((a, '15'), (b, '22')):
            guess=player.locator('#controller-limite-guess')
            guess.fill(number,timeout=6500)
            player.get_by_role('button',name=re.compile('ENVIAR PALPITE SECRETO')).click()
            player.get_by_role('button',name=re.compile('TOQUE DE NOVO')).click()
            expect(tid(player,'controller-limite-secret-locked')).to_be_visible(timeout=7000)
        click(tv,'limite-reveal-answer-btn')
        expect(tid(tv,'limite-exact-value-display')).to_be_visible(timeout=10000)
        if round_number == 0:
            tv.wait_for_timeout(5000)
            shot(tv,'09-limite-placar-tv')
        click(tv,'limite-next-round-btn',10000)
    expect(tid(tv,'gameover-screen')).to_be_visible(timeout=10000)
    assert_mark(tid(tv,'gameover-screen'))
    shot(tv,'10-limite-final-tv')
    print('Limite terminou com palpites dos dois celulares nas três rodadas',flush=True)

def local(chrome):
    tv=chrome.new_page(viewport={'width':1280,'height':840})
    tv.goto(BASE,wait_until='domcontentloaded')
    click(tv,'mode-continue-btn',12000)
    click(tv,'pregame-guest-avatar-btn')
    if not tid(tv,'modal-retro-avatar-picker-option-chico-moedas').count():
        tv.get_by_role('button',name='Bancada',exact=True).click()
    click(tv,'modal-retro-avatar-picker-option-chico-moedas')
    close=tid(tv,'retro-avatar-modal-close-btn')
    if close.count() and close.is_visible():
        close.click()
    assert_mark(tid(tv,'pregame-guest-avatar-btn'),'chico-moedas')
    for i in range(8):
        tid(tv,'pregame-guest-input').fill('Convidado '+str(i+1))
        click(tv,'pregame-add-guest-btn')
    roster=tv.locator('[data-testid^="roster-player-card-"]')
    expect(roster).to_have_count(8)
    animated=tv.locator('[data-avatar-format="animated"]')
    static=tv.locator('[data-avatar-format="static"]')
    expect(animated).to_have_count(6)
    expect(static.first).to_be_visible()
    shot(tv,'11-uma-tela-limite-animacoes')
    print('Uma tela só, oito convidados, 6 animações e WebPs para os excedentes',flush=True)

def compare(chrome):
    pairs=[]
    for base in ('https://roda-de-bobo.vercel.app', BASE):
        page=chrome.new_page(**MOBILE)
        page.goto(base+'/play',wait_until='domcontentloaded')
        click(page,'mobile-join-avatar-btn',15000)
        if not tid(page,'avatar-sheet-picker-option-caze').count():
            page.get_by_role('button',name='Bancada',exact=True).click()
        click(page,'avatar-sheet-picker-option-caze')
        click(page,'avatar-sheet-done-btn')
        card=tid(page,'mobile-join-who-card')
        expect(card.locator('img')).to_be_visible(timeout=8500)
        ready(card)
        face=Image.open(io.BytesIO(card.screenshot()))
        click(page,'mobile-join-avatar-btn')
        sheet=tid(page,'avatar-sheet')
        expect(sheet.locator('img').first).to_be_visible(timeout=8500)
        ready(sheet)
        drawer=Image.open(io.BytesIO(sheet.screenshot()))
        pairs.append((face,drawer))
    width=360
    y=68
    canvas=Image.new('RGB',(width*2+48,max(a.height+b.height for a,b in pairs)+115),'#0b0e1c')
    d=ImageDraw.Draw(canvas)
    font=ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf',23)
    for i,(a,b) in enumerate(pairs):
        x=16+i*(width+16)
        d.text((x,16),('Antes · produção','Depois · branch local')[i],font=font,fill='white')
        canvas.paste(a,(x,y))
        canvas.paste(b,(x,y+a.height+16))
    canvas.save(OUT/'antes-depois.png')

with sync_playwright() as p:
    browser=p.chromium.launch()
    problems=[]
    _new_page=browser.new_page
    def new_page(**kw):
        page=_new_page(**kw)
        page.on('requestfailed', lambda r: problems.append('falhou '+r.url+' '+str(r.failure)) if '/avatars/' in r.url or '/assets/' in r.url else None)
        page.on('response', lambda r: problems.append(str(r.status)+' '+r.url) if r.status>=400 and r.url.startswith(BASE) else None)
        page.on('pageerror', lambda e: problems.append('erro JS '+str(e)))
        return page
    browser.new_page=new_page
    option=sys.argv[1]
    if option=='local':
        local(browser)
    elif option=='compare':
        compare(browser)
    else:
        tv,a,b=join_pair(browser, 'full' if option=='full' else '')
        if option in ('desembola','limite'):
            game_setup(tv,option)
            (finish_desembola if option=='desembola' else finish_limite)(tv,a,b)
    print('PROBLEMAS', len(problems), *problems[:20], sep='\n')
