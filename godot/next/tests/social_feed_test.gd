extends SceneTree

const SocialServiceType=preload("res://scripts/social_service.gd")

func _initialize():
	var social=SocialServiceType.new()
	assert(social.get_feed("friends").size()==1)
	assert(social.get_feed("public").size()==2)
	assert(social.create_post("Survivor-01","Public field report","public").ok)
	assert(social.get_feed("public").size()==3)
	assert(not social.create_post("Survivor-01","","friends").ok)
	print("Social feed visibility contract OK")
	quit()
