from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from prog_missions import mailed_card_sets, map_mission_records, stage_counts
from prog_struct import name_id


class CardRecord:
    def __init__(self, delta, value):
        self.start = delta
        self.value = value
        self.structures = {
            0x41d6f894:(96528,[(147944264,12,64,delta-65536,0x41d6f958)]),
            0x41d6f958:(24,[(1858573308,12,0,0,0x41d6f959)])}

    def records(self, kind, fields):
        return [{'_frame':self,147944264:self.start}]

    def offsets(self, frame, kind, fields):
        return {1999202797:0}

    def record(self, frame, base, fields, offsets):
        assert base == self.start
        return {1999202797:self.value}


class MissionMapTests(unittest.TestCase):
    def test_card_set_bit_count_and_two_layouts(self):
        for offset in (96144,96152):
            self.assertEqual(mailed_card_sets(CardRecord(offset,0)),0)
            self.assertEqual(mailed_card_sets(CardRecord(offset,0x800|0x1000)),1)
            self.assertEqual(mailed_card_sets(CardRecord(offset,0x1fff)),12)

    def test_clues_use_specific_site_and_protagonist(self):
        pages={name_id('JOURNAL_RC_KILLER1_TREE_JN'),name_id('JOURNAL_RC_KILLER1_RAILROAD_AR')}
        self.assertEqual(map_mission_records({},pages,0,{})['killerClues'],
                         {'RAILROAD':True,'TREE':True,'ROCK':False})

    def test_jack_hall_maps_and_final_gold_are_separate(self):
        values = {name_id('TREASURE_HUNT_LOOT_01'):1,name_id('TREASURE_HUNT_LOOT_02'):1,
                  name_id('TREASURE_HUNT_LOOT_04'):0}
        self.assertEqual(map_mission_records({},set(),0,values)['jackHall'],[True,True,None,False])

    def test_missing_registration_is_unknown(self):
        stages={101:True,102:True,103:True,104:False,105:False}
        self.assertEqual(stage_counts(stages)['a31'],{'current':3,'target':5,'unit':'stages'})
        del stages[105]
        self.assertIsNone(stage_counts(stages)['a31']['current'])
