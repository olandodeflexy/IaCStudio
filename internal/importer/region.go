package importer

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/hashicorp/hcl/v2"
	"github.com/hashicorp/hcl/v2/hclparse"
	"github.com/hashicorp/hcl/v2/hclsyntax"
	"github.com/zclconf/go-cty/cty"

	"github.com/iac-studio/iac-studio/internal/generator"
)

// providerSettings is the part of a provider block that decides where the
// resources are created.
type providerSettings struct {
	region    string
	projectID string
}

// addProviderSettings fills in the region (and the Google Cloud project ID),
// so that the new project starts in the same place as the imported one. What
// can't be read for certain stays empty and gets a warning.
func addProviderSettings(project *DetectedProject, root string, tfFiles []string) {
	provider := project.Provider
	if provider == "multi" {
		provider = "aws"
		project.Warnings = append(project.Warnings,
			"This project uses more than one cloud provider. The new project only gets a provider block for AWS: add the others to main.tf before you plan.")
	}
	if provider != "aws" && provider != "google" {
		return
	}

	found := findProviderSettings(root, tfFiles, provider)
	if generator.ValidRegion(found.region) {
		project.Region = found.region
	} else {
		project.Warnings = append(project.Warnings,
			fmt.Sprintf("Couldn't tell the region from these files. The new project starts in %s: check variables.tf before you plan.", generator.DefaultRegion(provider)))
	}
	if provider != "google" {
		return
	}
	if generator.ValidProjectID(found.projectID) {
		project.ProjectID = found.projectID
	} else {
		project.Warnings = append(project.Warnings,
			"Couldn't tell the Google Cloud project from these files. Set project_id in variables.tf before you plan.")
	}
}

// findProviderSettings reads the default provider block that is nearest to the
// imported folder. Blocks that are equally near, such as environments/dev and
// environments/prod, have to agree on a value; otherwise it stays empty.
func findProviderSettings(root string, tfFiles []string, provider string) providerSettings {
	filesByDir := map[string][]string{}
	for _, file := range tfFiles {
		dir := filepath.Dir(file)
		filesByDir[dir] = append(filesByDir[dir], file)
	}

	var nearest providerSettings
	nearestDepth := -1
	for dir, files := range filesByDir {
		settings, ok := readProviderBlock(dir, files, provider)
		if !ok {
			continue
		}
		depth := 0
		if rel, err := filepath.Rel(root, dir); err == nil && rel != "." {
			depth = strings.Count(rel, string(filepath.Separator)) + 1
		}
		switch {
		case nearestDepth == -1 || depth < nearestDepth:
			nearest, nearestDepth = settings, depth
		case depth == nearestDepth:
			if settings.region != nearest.region {
				nearest.region = ""
			}
			if settings.projectID != nearest.projectID {
				nearest.projectID = ""
			}
		}
	}
	return nearest
}

// readProviderBlock reads the default (not aliased) block of a provider in one
// folder. It reports false when the folder has none.
func readProviderBlock(dir string, files []string, provider string) (providerSettings, bool) {
	parser := hclparse.NewParser()
	var blocks hclsyntax.Blocks
	for _, path := range files {
		file, diags := parser.ParseHCLFile(path)
		if diags.HasErrors() {
			continue // ScanProject has already warned about this file
		}
		if body, ok := file.Body.(*hclsyntax.Body); ok {
			blocks = append(blocks, body.Blocks...)
		}
	}

	for _, block := range blocks {
		if block.Type != "provider" || len(block.Labels) != 1 || block.Labels[0] != provider {
			continue
		}
		if _, aliased := block.Body.Attributes["alias"]; aliased {
			continue
		}
		values := knownValues(parser, dir, blocks)
		return providerSettings{
			region:    knownString(block.Body.Attributes["region"], values),
			projectID: knownString(block.Body.Attributes["project"], values),
		}, true
	}
	return providerSettings{}, false
}

// knownValues collects the variables and locals of a folder that have a value
// before Terraform runs. Files with values win over defaults, in Terraform's
// own order.
func knownValues(parser *hclparse.Parser, dir string, blocks hclsyntax.Blocks) *hcl.EvalContext {
	variables := map[string]cty.Value{}
	for _, block := range blocks {
		if block.Type != "variable" || len(block.Labels) != 1 {
			continue
		}
		if attr, ok := block.Body.Attributes["default"]; ok {
			if value, diags := attr.Expr.Value(nil); !diags.HasErrors() {
				variables[block.Labels[0]] = value
			}
		}
	}
	for _, path := range valueFiles(dir) {
		var file *hcl.File
		var diags hcl.Diagnostics
		if strings.HasSuffix(path, ".json") {
			file, diags = parser.ParseJSONFile(path)
		} else {
			file, diags = parser.ParseHCLFile(path)
		}
		if diags.HasErrors() {
			continue
		}
		attrs, _ := file.Body.JustAttributes()
		for name, attr := range attrs {
			if value, diags := attr.Expr.Value(nil); !diags.HasErrors() {
				variables[name] = value
			}
		}
	}

	known := &hcl.EvalContext{Variables: map[string]cty.Value{"var": cty.ObjectVal(variables)}}
	locals := map[string]cty.Value{}
	for _, block := range blocks {
		if block.Type != "locals" {
			continue
		}
		for name, attr := range block.Body.Attributes {
			if value, diags := attr.Expr.Value(known); !diags.HasErrors() {
				locals[name] = value
			}
		}
	}
	known.Variables["local"] = cty.ObjectVal(locals)
	return known
}

// valueFiles lists the files that Terraform loads by itself, in the order in
// which later ones win.
func valueFiles(dir string) []string {
	var first, auto []string
	entries, err := os.ReadDir(dir) // sorted by name
	if err != nil {
		return nil
	}
	for _, entry := range entries {
		name := entry.Name()
		switch {
		case name == "terraform.tfvars" || name == "terraform.tfvars.json":
			first = append(first, filepath.Join(dir, name))
		case strings.HasSuffix(name, ".auto.tfvars") || strings.HasSuffix(name, ".auto.tfvars.json"):
			auto = append(auto, filepath.Join(dir, name))
		}
	}
	return append(first, auto...)
}

// knownString returns the text an attribute stands for, or "" when the files
// alone don't decide it.
func knownString(attr *hclsyntax.Attribute, values *hcl.EvalContext) string {
	if attr == nil {
		return ""
	}
	value, diags := attr.Expr.Value(values)
	if diags.HasErrors() || !value.IsKnown() || value.IsNull() || value.Type() != cty.String {
		return ""
	}
	return value.AsString()
}
