CREATE TABLE `admin_audit_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`actor_user_id` text NOT NULL,
	`action` text NOT NULL,
	`target_type` text NOT NULL,
	`target_id` text,
	`server_id` text,
	`summary` text NOT NULL,
	`occurred_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `admin_audit_time_idx` ON `admin_audit_logs` (`occurred_at`);--> statement-breakpoint
CREATE INDEX `admin_audit_actor_time_idx` ON `admin_audit_logs` (`actor_user_id`,`occurred_at`);--> statement-breakpoint
CREATE INDEX `admin_audit_action_time_idx` ON `admin_audit_logs` (`action`,`occurred_at`);