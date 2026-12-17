class_name SocialService
extends RefCounted

signal party_changed(members: Array)
signal chat_received(channel: String, message: String)
signal feed_changed(posts: Array)

var party: Array = []
var posts: Array = [
	{"author":"Mara","body":"Looking for two players for a Millbrook Haven supply run. Add me as a friend to join.","visibility":"friends","age":"18m","kind":"player"},
	{"author":"Ironclad Community","body":"New crafting stations and the Sharktooth Island sector map are now available for testing.","visibility":"public","age":"1h","kind":"community"}
]
var friends:Array=["Mara"]

func create_post(author:String, body:String, visibility:String = "friends") -> Dictionary:
	body=body.strip_edges()
	if body.is_empty():
		return {"ok":false,"message":"Write something before posting."}
	if visibility not in ["friends","public"]:
		return {"ok":false,"message":"Choose Friends or Public visibility."}
	posts.push_front({"author":author,"body":body,"visibility":visibility,"age":"now","kind":"player"})
	feed_changed.emit(posts)
	return {"ok":true,"message":"Posted to %s." % visibility}

func get_feed(visibility:String = "friends") -> Array:
	if visibility=="public":
		return posts.duplicate(true)
	return posts.filter(func(post): return post.visibility=="friends" and (post.author in friends or post.author=="Survivor-01"))

func invite(player_id: String) -> void:
	if player_id not in party:
		party.append(player_id)
		party_changed.emit(party)

func leave_party(player_id: String) -> void:
	party.erase(player_id)
	party_changed.emit(party)

func send_chat(channel: String, message: String) -> void:
	chat_received.emit(channel,message)
