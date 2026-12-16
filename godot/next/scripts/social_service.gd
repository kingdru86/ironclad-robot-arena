class_name SocialService
extends RefCounted

signal party_changed(members: Array)
signal chat_received(channel: String, message: String)

var party: Array = []

func invite(player_id: String) -> void:
	if player_id not in party:
		party.append(player_id)
		party_changed.emit(party)

func leave_party(player_id: String) -> void:
	party.erase(player_id)
	party_changed.emit(party)

func send_chat(channel: String, message: String) -> void:
	chat_received.emit(channel,message)
