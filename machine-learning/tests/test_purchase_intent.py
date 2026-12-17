import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from purchase_intent import (
    MODEL_VERSION,
    load_model_artifact,
    score_saved_model,
    train_and_score,
)


def training_session(label, index):
    return {
        "label": label,
        "page_views": 1 + index % 4,
        "product_views": (index % 4) + label,
        "searches": index % 3,
        "favorites": label,
    }


class PurchaseIntentTests(unittest.TestCase):
    def test_insufficient_data_does_not_generate_predictions(self):
        result = train_and_score(
            {
                "trainingSessions": [
                    training_session(index % 2, index) for index in range(19)
                ],
                "activeSessions": [
                    {"sessionId": "active", **training_session(0, 20)}
                ],
            }
        )

        self.assertEqual(result["status"], "insufficient_data")
        self.assertEqual(result["predictions"], [])

    def test_trained_model_scores_active_sessions_without_returning_extra_data(self):
        result = train_and_score(
            {
                "trainingSessions": [
                    training_session(int(index < 6), index) for index in range(24)
                ],
                "activeSessions": [
                    {
                        "sessionId": "active-1",
                        "email": "not-used@example.com",
                        **training_session(0, 25),
                    }
                ],
            }
        )

        self.assertEqual(result["status"], "trained")
        self.assertEqual(result["modelVersion"], MODEL_VERSION)
        self.assertEqual(result["scoredSessions"], 1)
        self.assertEqual(set(result["predictions"][0]), {"sessionId", "score"})
        self.assertGreaterEqual(result["predictions"][0]["score"], 0)
        self.assertLessEqual(result["predictions"][0]["score"], 1)

    def test_invalid_features_are_rejected(self):
        with self.assertRaisesRegex(ValueError, "page_views"):
            train_and_score(
                {
                    "trainingSessions": [
                        {
                            "label": 0,
                            "page_views": -1,
                            "product_views": 0,
                            "searches": 0,
                            "favorites": 0,
                        }
                    ],
                    "activeSessions": [],
                }
            )

    def test_trained_model_is_persisted_and_can_score_after_reload(self):
        with TemporaryDirectory() as directory:
            model_path = Path(directory) / "purchase_intent.joblib"
            training_sessions = [
                training_session(int(index < 6), index) for index in range(24)
            ]
            result = train_and_score(
                {
                    "trainingSessions": training_sessions,
                    "activeSessions": [],
                },
                model_path=model_path,
            )
            artifact = load_model_artifact(model_path)
            scored = score_saved_model(
                {
                    "activeSessions": [
                        {
                            "sessionId": "active-1",
                            "email": "not-returned@example.com",
                            **training_session(0, 25),
                        }
                    ]
                },
                artifact,
            )

        self.assertEqual(result["status"], "trained")
        self.assertEqual(artifact["metadata"]["modelVersion"], MODEL_VERSION)
        self.assertEqual(scored["scoredSessions"], 1)
        self.assertEqual(set(scored["predictions"][0]), {"sessionId", "score"})

    def test_sufficient_training_persists_model_without_active_sessions(self):
        with TemporaryDirectory() as directory:
            model_path = Path(directory) / "purchase_intent.joblib"
            result = train_and_score(
                {
                    "trainingSessions": [
                        training_session(int(index < 6), index) for index in range(24)
                    ],
                    "activeSessions": [],
                },
                model_path=model_path,
            )
            artifact = load_model_artifact(model_path)

        self.assertEqual(result["status"], "trained")
        self.assertTrue(artifact["metadata"]["trainedAt"])

    def test_boolean_is_not_accepted_as_a_training_label(self):
        with self.assertRaisesRegex(ValueError, "binary label"):
            train_and_score(
                {
                    "trainingSessions": [
                        {
                            "label": True,
                            "page_views": 0,
                            "product_views": 0,
                            "searches": 0,
                            "favorites": 0,
                        }
                    ],
                    "activeSessions": [],
                }
            )


if __name__ == "__main__":
    unittest.main()
