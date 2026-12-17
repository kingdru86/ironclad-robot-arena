extends SceneTree

const SocialServiceType=preload("res://scripts/social_service.gd")

func _initialize():
	var social=SocialServiceType.new()
	assert(social.get_feed("friends").size()==1)
	assert(social.get_feed("public").size()==2)
	assert(social.create_post("Survivor-01","Public field report","public").ok)
	assert(social.get_feed("public").size()==3)
	assert(not social.create_post("Survivor-01","","friends").ok)
	assert(social.my_games.is_empty())
	assert(social.add_game("ironclad-new-world").ok)
	assert(social.has_game("ironclad-new-world"))
	social.remove_game("ironclad-new-world")
	assert(not social.has_game("ironclad-new-world"))
	assert(social.add_friend("Damon").ok)
	assert(not social.add_friend("Damon").ok)
	assert(social.send_message("Damon","Meet at Foundry City.").ok)
	assert(social.messages.size()==1)
	print("Social feed visibility contract OK")
	quit()
