-- Synthetic fixtures only; all writes roll back.
BEGIN;
DO $$
DECLARE actor uuid; did uuid; org uuid; fid uuid; cid uuid;
BEGIN
 INSERT INTO brealth.identity(issuer,subject,display_name) VALUES('supabase',gen_random_uuid()::text,'Solo test') RETURNING id INTO actor;
 INSERT INTO brealth.organization(public_code,name,kind) VALUES(gen_random_uuid()::text,'Solo test','care_provider') RETURNING id INTO org;
 INSERT INTO brealth.facility(organization_id,public_code,name,kind,address,location)
 VALUES(org,gen_random_uuid()::text,'Solo clinic','clinic','Test street','SRID=4326;POINT(77 12)') RETURNING id INTO fid;
 INSERT INTO brealth.organization_member(identity_id,organization_id,role) VALUES(actor,org,'owner');
 INSERT INTO brealth.doctor(identity_id,public_code,full_name,registration_authority,registration_number,practice_started_on,credential_status)
 VALUES(actor,gen_random_uuid()::text,'Solo test','Test council',gen_random_uuid()::text,'2020-01-01','verified') RETURNING id INTO did;
 INSERT INTO brealth.doctor_facility(doctor_id,facility_id) VALUES(did,fid);
 INSERT INTO brealth.verification_case(doctor_id,status) VALUES(did,'verified') RETURNING id INTO cid;
 INSERT INTO brealth.verification_document(case_id,kind,bucket_id,storage_path,version,status)
 SELECT cid,kind,'doctor-licenses',gen_random_uuid()::text,1,'approved'
 FROM unnest(ARRAY['medical_registration','medical_degree','clinic_operating_licence']) kind;
 UPDATE brealth.verification_case SET status='verified' WHERE id=cid;
 IF (SELECT verification_status FROM brealth.facility WHERE id=fid)<>'verified' THEN RAISE EXCEPTION 'Approved solo clinic not synchronized'; END IF;

 UPDATE brealth.facility SET verification_status='pending' WHERE id=fid;
 PERFORM brealth.sync_verified_solo_clinic(cid);
 IF (SELECT verification_status FROM brealth.facility WHERE id=fid)<>'verified' THEN RAISE EXCEPTION 'Backfill failed'; END IF;

 UPDATE brealth.facility SET verification_status='suspended' WHERE id=fid;
 PERFORM brealth.sync_verified_solo_clinic(cid);
 IF (SELECT verification_status FROM brealth.facility WHERE id=fid)<>'suspended' THEN RAISE EXCEPTION 'Suspension overridden'; END IF;

 UPDATE brealth.facility SET verification_status='pending' WHERE id=fid;
 INSERT INTO brealth.verification_document(case_id,kind,bucket_id,storage_path,version,status)
 VALUES(cid,'clinic_operating_licence','doctor-licenses',gen_random_uuid()::text,2,'pending');
 PERFORM brealth.sync_verified_solo_clinic(cid);
 IF (SELECT verification_status FROM brealth.facility WHERE id=fid)<>'pending' THEN RAISE EXCEPTION 'Unapproved latest licence accepted'; END IF;
 UPDATE brealth.verification_document SET status='approved' WHERE case_id=cid AND version=2;

 UPDATE brealth.organization_member SET active=false WHERE identity_id=actor;
 PERFORM brealth.sync_verified_solo_clinic(cid);
 IF (SELECT verification_status FROM brealth.facility WHERE id=fid)<>'pending' THEN RAISE EXCEPTION 'Inactive ownership accepted'; END IF;
 UPDATE brealth.organization_member SET active=true WHERE identity_id=actor;

 INSERT INTO brealth.verification_case(facility_id) VALUES(fid);
 PERFORM brealth.sync_verified_solo_clinic(cid);
 IF (SELECT verification_status FROM brealth.facility WHERE id=fid)<>'pending' THEN RAISE EXCEPTION 'Separate facility review overridden'; END IF;
 IF has_function_privilege('authenticated','brealth.sync_verified_solo_clinic(uuid)','EXECUTE') THEN RAISE EXCEPTION 'Client can bypass review'; END IF;
END $$;
SELECT 'solo_clinic_verification_smoke_passed' AS result;
ROLLBACK;
