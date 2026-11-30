"""黑市配方按本存档角色背包计数，材料和成品分别读取。"""
from collections import Counter
from functools import lru_cache
import json
from pathlib import Path

from prog_struct import name_id
from save_reader import SaveError


@lru_cache(maxsize=1)
def fence_catalog():
    location = Path(__file__).parent / 'web' / 'assets' / 'fence.json'
    return json.loads(location.read_text(encoding='utf-8'))


def read_fence(save, checks):
    catalog = fence_catalog()
    character = [i for i in save.items if i.id == 0x4F31C2D3 and i.slot == 0xDEA71BFA and i.quantity > 0]
    if len(character) != 1:
        raise SaveError('角色库存不唯一，无法读取黑市材料')
    satchel, wallet, cash = map(name_id, ('SLOTID_SATCHEL', 'SLOTID_CURRENCY', 'CURRENCY_CASH'))
    quantities, cents = Counter(), 0
    for item in save.items:
        if item.parent != character[0].guid:
            continue
        if item.slot == satchel:
            quantities[item.id] += item.quantity
        elif item.slot == wallet and item.id == cash:
            cents += item.quantity
    stock = {key: quantities[name_id('PROVISION_' + key)] for key in catalog['materials']}
    locations = {}
    for product, key in (('tk15', 'RF_WOOD_COBALT'), ('tk16', 'RS_ABALONE_SHELL_FRAGMENT')):
        # 成品可以证明它的专用材料曾取得。空背包单独不能证明从未捡过。
        collected = True if stock[key] > 0 or checks.get(product) else None
        locations[catalog['materials'][key]['marker']] = collected
    return {'stock': stock, 'cashCents': cents, 'locations': locations}
