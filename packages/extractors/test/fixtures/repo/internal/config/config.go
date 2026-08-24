package config

// Config is the fully-resolved configuration.
type Config struct {
	BaseURL  string `env:"OSCTF_BASE_URL,required"` // public origin
	HTTPAddr string `env:"OSCTF_HTTP_ADDR" envDefault:":8080"`

	// InstanceTTL is how long a per-team instance lives before the scheduler
	// destroys it.
	//
	// Zero disables expiry entirely, which is only sensible for a lab.
	InstanceTTL time.Duration `env:"OSCTF_INSTANCE_TTL" envDefault:"3600s"`

	TeamInstanceQuota int `env:"OSCTF_TEAM_INSTANCE_QUOTA" envDefault:"3"` // concurrent per team

	// AllowUnisolatedInstances overrides the fail-closed refusal to start CONTAINER
	// challenges when the daemon does not enforce per-team network isolation.
	AllowUnisolatedInstances bool `env:"OSCTF_ALLOW_UNISOLATED_INSTANCES" envDefault:"false"`

	AdminPassword string `env:"OSCTF_ADMIN_PASSWORD"`

	LogFormat string `env:"OSCTF_LOG_FORMAT" envDefault:"json"`
}

func (c *Config) finalize() error {
	var problems []string

	if c.InstanceTTL < 0 {
		problems = append(problems, "OSCTF_INSTANCE_TTL must be >= 0")
	}
	if c.TeamInstanceQuota < 1 {
		problems = append(problems, "OSCTF_TEAM_INSTANCE_QUOTA must be >= 1")
	}
	switch c.LogFormat {
	case "json", "text":
	default:
		problems = append(problems, "OSCTF_LOG_FORMAT must be 'json' or 'text'")
	}
	return nil
}
