import unittest
from unittest.mock import patch
from _support import SCRATCH, paths, rpc, api


class Boundary(unittest.TestCase):
    def test_offline_suite_ignores_active_host(self):
        self.assertEqual(paths.data_dir(), SCRATCH)

    def test_fastapi_injects_request_on_every_route(self):
        router = api.build_router()
        if router is None:
            self.skipTest('FastAPI not installed')
        for route in router.routes:
            self.assertEqual(route.dependant.request_param_name, 'request', route.path)

    def test_false_strings_never_authorize(self):
        with patch.object(rpc.advisor_mod, 'sweep_now') as sweep:
            out = rpc.advisor_run_handler({'confirmed': 'false'})
            sweep.assert_not_called()
            self.assertFalse(out['ok'])

    def test_invalid_node_filter_is_not_apply_all(self):
        with patch.object(rpc.actions_mod, 'create_tasks') as create:
            out = rpc.create_tasks_handler({'workflow_id': 'w', 'confirmed': True, 'node_ids': 'a'})
            create.assert_not_called()
            self.assertFalse(out['ok'])
