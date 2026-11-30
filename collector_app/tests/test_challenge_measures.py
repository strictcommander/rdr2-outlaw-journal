"""挑战目标必须同时匹配类别、级别、存档分数类型和条件。"""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from prog_challenges import active_measure, BREED_GOALS, MEAT_GOALS
from prog_struct import name_id


class ChallengeMeasures(unittest.TestCase):
    def test_missing_score_and_saved_zero_are_different(self):
        key = name_id('ACW_SURV_RANK_01_BLUEGILL')
        for points in (None, 0, 1, 2):
            leaves = None if points is None else [(0, None, points)]
            _, row, _ = active_measure('SURV', 1, {key: (False, leaves, False)})
            self.assertEqual(row, {'current': points, 'target': 3})

    def test_berries_count_each_recorded_species_once(self):
        key = name_id('ACW_HERB_RANK_02_BERRIES')
        sources = [(3, 11, 5), (3, 11, 1), (3, 15, 2), (3, 20, 0)]
        _, row, _ = active_measure('HERB', 2, {key: (False, sources, True)})
        self.assertEqual(row, {'current': 2, 'target': 4})

    def test_unknown_stat_and_a_different_goal_do_not_create_counts(self):
        key = name_id('ACW_HUNT_RANK_03_BINOCULARS')
        for goals in ({}, {key: (False, None, False)}, {key: (False, [(7, None, 3)], False)}):
            _, row, _ = active_measure('HUNT', 3, goals)
            self.assertEqual(row, {'current': None, 'target': 10})

    def test_completed_subgoals_use_their_exact_child_id(self):
        for family, suffixes, child_prefix in (('HERB', MEAT_GOALS, 'he10_meat_'),
                                               ('HORSE', BREED_GOALS, 'ho10_breed_')):
            goals = {name_id(f'ACW_{family}_RANK_10_' + part): (i in (1, 3), None, False)
                     for i, part in enumerate(suffixes, 1)}
            _, row, subgoals = active_measure(family, 10, goals)
            self.assertEqual(row, {'current': 2, 'target': len(suffixes)})
            self.assertEqual({sid for sid, done in subgoals.items() if done}, {child_prefix+'1', child_prefix+'3'})

    def test_partial_or_missing_multisite_objectives(self):
        keys = [name_id('ACW_GAMB_RANK_04_POKER_' + suffix) for suffix in ('VAL', 'SDN', 'FNS')]
        goals = {key: (i == 1, None, False) for i, key in enumerate(keys)}
        self.assertEqual(active_measure('GAMB', 4, goals)[1], {'current': 1, 'target': 3})
        del goals[keys[0]]
        self.assertIsNone(active_measure('GAMB', 4, goals)[1]['current'])


if __name__ == '__main__':
    unittest.main()
