#!/bin/sh
# Creates the database roles of technical/02 §2.2 and the two databases.
# Passwords come from the container environment (never committed).
set -eu

psql -v ON_ERROR_STOP=1 --username postgres <<SQL
CREATE ROLE aube_migrator LOGIN PASSWORD '${MIGRATOR_DB_PASSWORD}';
CREATE ROLE aube_app LOGIN PASSWORD '${APP_DB_PASSWORD}';
CREATE ROLE aube_readonly LOGIN PASSWORD '${READONLY_DB_PASSWORD}';
CREATE ROLE keycloak LOGIN PASSWORD '${KEYCLOAK_DB_PASSWORD}';

CREATE DATABASE aube_app OWNER aube_migrator;
CREATE DATABASE keycloak OWNER keycloak;
-- Prisma migrate needs a shadow database in development only.
CREATE DATABASE aube_shadow OWNER aube_migrator;
SQL

psql -v ON_ERROR_STOP=1 --username postgres --dbname aube_app <<SQL
REVOKE ALL ON SCHEMA public FROM PUBLIC;
ALTER SCHEMA public OWNER TO aube_migrator;
GRANT USAGE ON SCHEMA public TO aube_app, aube_readonly;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
-- Tables created by the migration role are readable/writable by the runtime role;
-- the constraints migration then revokes UPDATE/DELETE on immutable tables.
ALTER DEFAULT PRIVILEGES FOR ROLE aube_migrator IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO aube_app;
ALTER DEFAULT PRIVILEGES FOR ROLE aube_migrator IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO aube_app;
ALTER DEFAULT PRIVILEGES FOR ROLE aube_migrator IN SCHEMA public GRANT SELECT ON TABLES TO aube_readonly;
-- pg-boss queue schema, owned by the runtime role (ADR-004)
CREATE SCHEMA pgboss AUTHORIZATION aube_app;
-- pg-boss issues CREATE SCHEMA IF NOT EXISTS at start (checked before existence).
-- The runtime role still has no DDL rights in the public schema.
GRANT CREATE ON DATABASE aube_app TO aube_app;
SQL

psql -v ON_ERROR_STOP=1 --username postgres --dbname aube_shadow <<SQL
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
ALTER SCHEMA public OWNER TO aube_migrator;
SQL
