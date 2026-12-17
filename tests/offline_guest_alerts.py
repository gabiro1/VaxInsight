"""End-to-end handler tests with in-memory records, a capturing mail fake and network guard."""
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parent))
from offline_fact_checks import isolated_main
import offline_guest_questions
import offline_guest_cases


class Alerts(unittest.TestCase):
    def setUp(self):
        from app.api.routes import guest_alert_settings as routes
        self.routes=routes
        self.enterContext(patch.object(routes.settings,"GUEST_EMAIL_ALERTS_ENABLED",True))
        self.mail=self.enterContext(patch.object(routes.guest_alerts,"send_guest_message"))
        self.limit=self.enterContext(patch.object(routes,"enforce_rate_limit"))

    def setup_case(self,kind):
        from app.models.guest_alert import GuestSubscription, GuestAlertEvent
        fixture = (offline_guest_questions.GuestQuestions if kind=="question" else offline_guest_cases.GuestCaseTests)()
        fixture.setUp()
        self.addCleanup(fixture.doCleanups)
        self.db=fixture.db
        self.res=fixture.res
        for table in [GuestSubscription.__table__,GuestAlertEvent.__table__]:
            table.create(self.db.get_bind())
        if kind=="question":
            receipt=fixture.ask()
            self.keys=dict(kind=kind,reference=str(receipt.reference),tracking_code=receipt.tracking_code)
            def answer():
                fixture.h.answer(receipt.reference,fixture.h.PrivateAnswerCreate(response="Synthetic private wording"),fixture.expert,self.db)
            read=lambda: fixture.track(receipt)
        else:
            self.keys=dict(kind=kind,**fixture.keys)
            fixture.send()
            answer=lambda: fixture.answer(fixture.expert)
            read=fixture.read
        return fixture,answer,read

    def settings_call(self,op,**values):
        schema={"subscribe":self.routes.Subscribe,"verify":self.routes.Verify}.get(op,self.routes.Keys)
        return getattr(self.routes,op)(schema(**(self.keys|values)),None,self.res,self.db)

    def subscribe(self):
        self.settings_call("subscribe",address="fixture@example.org",language="fr",consent=True)
        return self.mail.call_args.args[2].split()[-1]

    def test_question_verified_retry(self):
        from fastapi import HTTPException
        from app.models.guest_alert import GuestAlertEvent
        from app.services.email import EmailDeliveryError
        _,answer,read=self.setup_case("question")
        with self.assertRaises(HTTPException):
            self.settings_call("status",tracking_code="x"*43)
        with self.assertRaises(HTTPException):
            self.settings_call("subscribe",address="fixture@example.org",language="fr",consent=False)
        first=self.subscribe()
        code=self.subscribe()
        with self.assertRaises(HTTPException):
            self.settings_call("verify",verification=first)
        self.settings_call("verify",verification=code)
        with self.assertRaises(HTTPException):
            self.settings_call("verify",verification=code)
        answer()
        self.assertEqual(read().answer,"Synthetic private wording")
        event=self.db.query(GuestAlertEvent).one()
        self.mail.reset_mock()
        self.mail.side_effect=EmailDeliveryError("Fake transport")
        self.routes.guest_alerts.dispatch(self.db)
        self.assertEqual(event.attempts,1)
        self.mail.side_effect=None
        event.due=0
        self.db.commit()
        self.routes.guest_alerts.dispatch(self.db)
        self.routes.guest_alerts.dispatch(self.db)
        self.assertEqual(self.mail.call_count,2)
        self.assertEqual(self.mail.call_args.args,("fixture@example.org",*self.routes.guest_alerts.COPY["fr"][2:]))
        for value in [self.keys["reference"],self.keys["tracking_code"],code,"Synthetic","http"]:
            self.assertNotIn(value," ".join(self.mail.call_args.args[1:]))
        self.assertGreater(self.limit.call_count,0)

    def test_outbox_failure_leaves_answer_available(self):
        from app.models.guest_alert import GuestAlertEvent
        _,answer,read=self.setup_case("question")
        self.settings_call("verify",verification=self.subscribe())
        GuestAlertEvent.__table__.drop(self.db.get_bind())
        with self.assertLogs("app.services.guest_alerts",level="WARNING") as log:
            answer()
        self.assertEqual(len(log.output),1)
        self.assertNotIn(self.keys["reference"],log.output[0])
        self.assertEqual(read().answer,"Synthetic private wording")

    def test_expiry_and_manual_tracking(self):
        from fastapi import HTTPException
        from app.models.guest_alert import GuestAlertEvent,GuestSubscription
        _,answer,read=self.setup_case("question")
        code=self.subscribe()
        self.db.query(GuestSubscription).one().expires=1
        self.db.commit()
        with self.assertRaises(HTTPException):
            self.settings_call("verify",verification=code)
        answer()
        self.assertEqual(self.db.query(GuestAlertEvent).count(),0)
        with patch.object(self.routes.settings,"GUEST_EMAIL_ALERTS_ENABLED",False):
            self.assertFalse(self.settings_call("status")["available"])
            self.assertEqual(read().status,"responded")
            self.routes.guest_alerts.dispatch(self.db)
        self.assertEqual(self.db.query(GuestSubscription).count(),0)

    def test_narrative_delivery(self):
        fixture,answer,read=self.setup_case("narrative")
        self.settings_call("verify",verification=self.subscribe())
        answer()
        answer()
        self.mail.reset_mock()
        self.routes.guest_alerts.dispatch(self.db)
        self.assertEqual(self.mail.call_count,1)
        self.assertEqual(read().messages[-1].kind,"expert_approved")

    def test_narrative_revision_and_withdrawal(self):
        fixture,answer,read=self.setup_case("narrative")
        self.settings_call("verify",verification=self.subscribe())
        answer()
        self.mail.reset_mock()
        fixture.case.version+=1
        self.db.commit()
        self.routes.guest_alerts.dispatch(self.db)
        self.mail.assert_not_called()
        data=fixture.r.Addition(expected_sequence=2,narrative_version=fixture.case.version,message="Fixture second")
        fixture.r.expert_approve(fixture.assignment.id,data,fixture.req,self.res,self.db,fixture.expert)
        self.settings_call("unsubscribe")
        self.routes.guest_alerts.dispatch(self.db)
        self.mail.assert_not_called()
        self.assertEqual(read().messages[-1].message,"Fixture second")

    def test_migration(self):
        from alembic.operations import Operations
        from alembic.migration import MigrationContext
        from importlib.util import module_from_spec,spec_from_file_location
        from sqlalchemy import inspect
        from app.models.guest_alert import GuestSubscription,GuestAlertEvent
        self.setup_case("question")
        path=Path(__file__).resolve().parents[1]/"backend/migrations/versions/o8q9r0s1t2u3_guest_alerts.py"
        spec=spec_from_file_location("alert_migration",path)
        mod=module_from_spec(spec)
        spec.loader.exec_module(mod)
        with self.db.get_bind().begin() as conn,Operations.context(MigrationContext.configure(conn)):
            GuestAlertEvent.__table__.drop(conn)
            GuestSubscription.__table__.drop(conn)
            mod.upgrade()
            mod.downgrade()
            self.assertFalse(inspect(conn).has_table("guest_subscriptions"))
            mod.upgrade()
        self.subscribe()
        with self.db.get_bind().begin() as conn,Operations.context(MigrationContext.configure(conn)),self.assertRaises(RuntimeError):
            mod.downgrade()


if __name__=="__main__":
    isolated_main()
