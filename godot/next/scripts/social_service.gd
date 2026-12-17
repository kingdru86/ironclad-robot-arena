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
var friends:Array=["Mara","Damon","Alex"]
var my_games:Array=[]
var messages:Array=[]
var profile:Dictionary={"status":"Online","bio":"Survivor of Sharktooth Island."}

func add_game(game_id:String) -> Dictionary:
	if game_id.strip_edges().is_empty(): return {"ok":false,"message":"Invalid game."}
	if game_id not in my_games: my_games.append(game_id)
	return {"ok":true,"message":"Game added to your shelf."}

func remove_game(game_id:String) -> void:
	my_games.erase(game_id)

func has_game(game_id:String) -> bool:
	return game_id in my_games

func add_friend(player_id:String) -> Dictionary:
	player_id=player_id.strip_edges()
	if player_id.is_empty(): return {"ok":false,"message":"Enter a player name."}
	if player_id in friends: return {"ok":false,"message":"That player is already your friend."}
	friends.append(player_id)
	return {"ok":true,"message":"Friend added."}

func send_message(player_id:String, body:String) -> Dictionary:
	body=body.strip_edges()
	if player_id.strip_edges().is_empty() or body.is_empty(): return {"ok":false,"message":"Choose a friend and write a message."}
	messages.append({"from":"You","to":player_id,"body":body,"age":"now"})
	chat_received.emit("private",body)
	return {"ok":true,"message":"Message sent."}

func update_profile(status:String, bio:String) -> Dictionary:
	status=status.strip_edges(); bio=bio.strip_edges()
	if status.is_empty(): return {"ok":false,"message":"Status cannot be empty."}
	profile={"status":status,"bio":bio}
	return {"ok":true,"message":"Profile updated."}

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
