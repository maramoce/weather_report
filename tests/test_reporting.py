import os
import unittest
from fastapi.testclient import TestClient
import api

class ReportingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(api.app)
        cls.provinces = cls.client.get('/provinces').json()['provinces']

    def test_history_every_province(self):
        for province in self.provinces:
            with self.subTest(province=province):
                r=self.client.get('/history',params={'province':province,'start':'2024-02-28','end':'2024-03-01'})
                self.assertEqual(r.status_code,200)
                body=r.json()
                self.assertEqual(body['source'],'historical_observations')
                self.assertEqual([x['date'] for x in body['observations']],['2024-02-28','2024-02-29','2024-03-01'])
                self.assertEqual(body['summary']['count'],3)
                self.assertAlmostEqual(body['summary']['rain_total'],sum(x['rain'] for x in body['observations']))

    def test_forecasts_all_25_provinces(self):
        for province in self.provinces:
            with self.subTest(province=province):
                defaults=self.client.get('/default-input',params={'province':province}).json()
                day=self.client.post('/predict/tomorrow',json=defaults)
                week=self.client.get('/predict/7days',params={'province':province})
                self.assertEqual(day.status_code,200)
                self.assertEqual(week.status_code,200)
                self.assertEqual(len(week.json()['forecast']),7)
                for key in ['max_temp','min_temp','rain_probability','date','will_rain']:
                    self.assertEqual(day.json()[key],week.json()['forecast'][0][key])

    def test_empty_and_bad_history(self):
        params={'province':self.provinces[0]}
        for extra in [{'start':'2025-02-01','end':'2024-01-01'},{'start':'invalid'}]:
            self.assertEqual(self.client.get('/history',params={**params,**extra}).status_code,422)
        r=self.client.get('/history',params={**params,'start':'2030-01-01','end':'2030-01-05'}).json()
        self.assertEqual(r['observations'],[])
        self.assertIsNone(r['summary'])
        self.assertEqual(self.client.get('/history',params={'province':'invalid'}).status_code,404)

    def test_models_real_artifact_and_json_null(self):
        response=self.client.get('/models')
        self.assertEqual(response.status_code,200)
        body=response.json()
        self.assertEqual(len(body['results']),27)
        self.assertEqual(body['source'],'packaged_evaluation_artifact')
        self.assertTrue(any(r['mae'] is None for r in body['results']))
        self.assertEqual(len(body['best_models']),3)

    def test_cors_exact_origin(self):
        allowed=os.environ.get('WEATHER_CORS_ORIGINS','').split(',')[0]
        if allowed:
            response=self.client.options('/provinces',headers={'Origin':allowed,'Access-Control-Request-Method':'GET'})
            self.assertEqual(response.headers.get('access-control-allow-origin'),allowed)
        response=self.client.get('/provinces',headers={'Origin':'https://unlisted.invalid'})
        self.assertNotIn('access-control-allow-origin',response.headers)

if __name__=='__main__': unittest.main()
