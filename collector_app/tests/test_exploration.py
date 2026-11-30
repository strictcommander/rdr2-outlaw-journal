"""日记、富饶地标和稀有武器的独立状态及地图对应。"""
import json
from pathlib import Path
import sys
import unittest

APP = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(APP))
from prog_exploration import journal_checks, rare_weapons, riches_steps, WEAPONS
from prog_struct import name_id
from save_reader import InventoryItem


class Journal:
    def __init__(self, *pages):
        self.pages = pages

    def records(self, name, fields):
        assert (name, fields) == ('CSaveJournal', {'writtenJournalEntries': (13, 0)})
        return [{'_frame': 1, 'writtenJournalEntries': 2}]

    def array(self, frame, address, name, fields):
        assert (frame, address, name, fields) == (1, 2, 'CSaveJournal__Data', {'name': (11, 7)})
        return [{'name': name_id(page)} for page in self.pages]


class ExplorationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        source = (APP / 'web/assets/js/map-markers.js').read_text('utf8')
        cls.markers = json.JSONDecoder().raw_decode(source.split('window.RDR2VerifiedMapMarkers = ')[1])[0]['markers']
        metadata = json.loads((APP / 'data/progress_catalog.json').read_text('utf8'))
        cls.catalog = metadata['items']
        cls.poi_titles = metadata['map_points_of_interest']

    def test_each_map_point_has_one_saved_page_check(self):
        points = [m for m in self.markers if m['category'] == 'points-of-interest']
        checks = journal_checks(Journal())
        self.assertEqual(len(points), 50)
        self.assertEqual({m['sourceIds'][0] for m in points}, set(checks))
        self.assertEqual(self.poi_titles, {m['sourceIds'][0]: m['zh'] for m in points})
        self.assertFalse(any(checks.values()))

    def test_distinct_drawings_and_player_variants(self):
        pages = Journal('JOURNAL_DISC_UTE_WICKIUP', 'JOURNAL_DISCOVER_TRAIL_TREES_TREE_03_JN',
                        'JOURNAL_DISC_STRANGE_STATUES_PAINTING_AR', 'JOURNAL_DISC_CRASHED_AIRSHIP_JN',
                        'JOURNAL_DISC_BRAITHWAITE_SECRET_JN', 'JOURNAL_DISC_GRAYS_SECRET_AR')
        self.assertEqual({k for k, v in journal_checks(pages).items() if v},
                         {'poi-wickiup', 'poi-trail-trees-3', 'poi-strange-statues-cave-painting',
                          'poi-flying-machine-west-elizabeth', 'poi-grays-secret'})
        pages = Journal('JOURNAL_DISC_FLYING_MACHINE_AR', 'JOURNAL_DISC_BRAITHWAITE_SECRET_AR')
        self.assertEqual({k for k, v in journal_checks(pages).items() if v},
                         {'poi-crashed-airship-new-austin', 'poi-braithwaites-secret'})

    def test_four_maps_do_not_complete_final_reward(self):
        data = {name_id(f'TREASURE_HUNT_LOOT_{i}'): int(i < 24) for i in range(20, 25)}
        actual = riches_steps(data)
        self.assertEqual(list(actual.values()), [1, 1, 1, 1, 0])
        del data[name_id('TREASURE_HUNT_LOOT_24')]
        self.assertIsNone(riches_steps(data)['d9-p5'])

    def test_treasure_map_checklist_uses_five_independent_keys(self):
        points = sorted((m for m in self.markers if m['groupId'] == 'd9'), key=lambda m: m['pointIndex'])
        self.assertEqual(points[0]['id'], 'd9')
        self.assertEqual([m['sourceIds'] for m in points], [[f'd9-p{i}'] for i in range(1, 6)])
        for m in points:
            row = self.catalog[m['sourceIds'][0]]
            self.assertEqual((row['parent'], row['title']), ('d9', m['zh']))

    def test_held_previously_acquired_and_absent_are_distinct(self):
        character = InventoryItem(0x4f31c2d3, 0xdea71bfa, 1, b'c', b'')
        weapons = InventoryItem(0x3711a8a8, 0xd3e21b7e, 1, b'w', b'c')
        def weapon(sid, parent, quantity=1):
            return InventoryItem(name_id('WEAPON_' + WEAPONS[sid][1]), 42, quantity, sid.encode(), parent)
        items = [character, weapons, weapon('w_flaco', b'w'), weapon('w_midnight', b'other'),
                 weapon('w_granger', b'w', 0)]
        history = {f'weapons-{i}': False for i in range(1, 64)}
        history['weapons-10'] = True
        result = rare_weapons(items, history, {'StoneHatchetOwned': True})
        self.assertEqual({k for k, v in result.items() if v['collected']}, {'w_flaco', 'w_calloway', 'w_stone'})
        self.assertEqual((result['w_flaco']['inInventory'], result['w_flaco']['everOwned']), (True, False))
        self.assertEqual((result['w_calloway']['inInventory'], result['w_calloway']['everOwned']), (False, True))
        self.assertIsNone(rare_weapons(items, history, {})['w_stone']['collected'])

    def test_rare_weapon_checklist_and_quest_are_distinct(self):
        self.assertEqual(len(WEAPONS), 24)
        self.assertTrue(set(WEAPONS) <= set(self.catalog))
        self.assertNotIn('d2', WEAPONS)
        self.assertEqual({key for key, row in self.catalog.items() if row['parent'] == 'd2'},
                         {'w_flaco', 'w_granger', 'w_midnight', 'w_calloway'})


if __name__ == '__main__':
    unittest.main()
