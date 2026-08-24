package main

func (r pluginRegistrar) Register(name, ptype string, c plugin.Caller) error {
	switch ptype {
	case "challenge_type":
		return r.challengeTypes.Register(name, challengeTypeAdapter{id: name, caller: c}, false)
	case "scoring":
		r.scoring.add(name, c)
	case "auth":
		return r.registerAuth(name, c)
	}
	return nil
}
