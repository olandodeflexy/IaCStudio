package generator

import (
	"fmt"
	"regexp"
)

// ScaffoldOptions says where a new Terraform or OpenTofu project starts. Empty
// values give the defaults: AWS in us-east-1.
type ScaffoldOptions struct {
	Provider  string `json:"provider"`   // google and azurerm get their own block, anything else gets aws
	Region    string `json:"region"`     // unused for azurerm, where each resource has a location
	ProjectID string `json:"project_id"` // Google Cloud only
}

var (
	// regionRE covers AWS (us-east-1, us-gov-west-1) and Google Cloud (europe-west1).
	regionRE = regexp.MustCompile(`^[a-z]+(-[a-z]+)+-?[0-9]+$`)
	// projectIDRE follows Google Cloud's rules, with the older "example.com:" prefix.
	projectIDRE = regexp.MustCompile(`^([a-z0-9.-]+:)?[a-z][a-z0-9-]{4,28}[a-z0-9]$`)
)

// ValidRegion reports whether value has the shape of a region. Placeholders
// and anything else that doesn't belong in a .tf file are refused.
func ValidRegion(value string) bool { return regionRE.MatchString(value) }

// ValidProjectID reports whether value can be a Google Cloud project ID.
func ValidProjectID(value string) bool { return projectIDRE.MatchString(value) }

// Validate checks the settings that are given; empty ones are fine.
func (o ScaffoldOptions) Validate() error {
	if o.Region != "" && !ValidRegion(o.Region) {
		return fmt.Errorf("invalid region: %q", o.Region)
	}
	if o.ProjectID != "" && !ValidProjectID(o.ProjectID) {
		return fmt.Errorf("invalid project_id: %q", o.ProjectID)
	}
	return nil
}

// DefaultRegion is the region a new project gets when none is given.
func DefaultRegion(provider string) string {
	if provider == "google" {
		return "us-central1"
	}
	return "us-east-1"
}

// scaffoldProvider returns the provider block for main.tf and the variables
// that it uses.
func scaffoldProvider(opts ScaffoldOptions) (block, variables string) {
	region := opts.Region
	if region == "" {
		region = DefaultRegion(opts.Provider)
	}

	switch opts.Provider {
	case "google":
		// Without a known project ID the variable gets no default. Terraform
		// then asks for it instead of working in the wrong project.
		projectDefault := ""
		if opts.ProjectID != "" {
			projectDefault = fmt.Sprintf("  default     = %q\n", opts.ProjectID)
		}
		return `provider "google" {
  project = var.project_id
  region  = var.region
}
`, fmt.Sprintf(`variable "project_id" {
  description = "Google Cloud project ID"
  type        = string
%s}

variable "region" {
  description = "Google Cloud region"
  type        = string
  default     = %q
}

`, projectDefault, region)
	case "azurerm":
		return `provider "azurerm" {
  features {}
}
`, ""
	default:
		return `provider "aws" {
  region = var.region
}
`, fmt.Sprintf(`variable "region" {
  description = "AWS region"
  type        = string
  default     = %q
}

`, region)
	}
}
