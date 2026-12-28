package api

import (
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// importFolders is a made-up home folder next to a projects folder, with
// other folders around them.
type importFolders struct {
	root     string
	home     string
	projects string
}

func newImportFolders(t *testing.T) importFolders {
	t.Helper()
	root := canonicalTempDir(t)
	folders := importFolders{
		root:     root,
		home:     filepath.Join(root, "home"),
		projects: filepath.Join(root, "projects"),
	}
	for _, dir := range []string{"home/infra", "home-two", "projects/demo", "projects-two", "other"} {
		path := filepath.Join(root, filepath.FromSlash(dir))
		if err := os.MkdirAll(path, 0o755); err != nil {
			t.Fatalf("create %s: %v", dir, err)
		}
		if err := os.WriteFile(filepath.Join(path, "main.tf"), []byte("resource \"aws_vpc\" \"main\" {\n}\n"), 0o644); err != nil {
			t.Fatalf("write main.tf in %s: %v", dir, err)
		}
	}
	useHome(t, folders.home)
	return folders
}

// useHome makes dir the home folder for the rest of the test.
func useHome(t *testing.T, dir string) {
	t.Helper()
	t.Setenv("HOME", dir)
	t.Setenv("USERPROFILE", dir)
}

func linkFolder(t *testing.T, target, link string) {
	t.Helper()
	if err := os.Symlink(target, link); err != nil {
		t.Skipf("cannot create links here: %v", err)
	}
}

func TestImportRefusesFoldersOutsideHomeAndProjects(t *testing.T) {
	folders := newImportFolders(t)
	linkFolder(t, filepath.Join(folders.root, "other"), filepath.Join(folders.home, "link-out"))
	linkFolder(t, filepath.Join(folders.root, "other"), filepath.Join(folders.projects, "link-out"))
	router := fullRouterForTest(t, folders.projects)

	tests := []struct {
		name string
		dir  string
	}{
		{name: "unrelated folder", dir: filepath.Join(folders.root, "other")},
		{name: "parent of both", dir: folders.root},
		{name: "name starts like home", dir: filepath.Join(folders.root, "home-two")},
		{name: "name starts like projects", dir: filepath.Join(folders.root, "projects-two")},
		{name: "dots leading out", dir: folders.home + "/infra/../../other"},
		{name: "link leading out of home", dir: filepath.Join(folders.home, "link-out")},
		{name: "link leading out of projects", dir: filepath.Join(folders.projects, "link-out")},
		// Refused like any other, so that the answer doesn't tell what exists there.
		{name: "missing folder", dir: filepath.Join(folders.root, "missing")},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := postJSON(t, router, "/api/import", map[string]string{"path": tt.dir})
			if rec.Code != http.StatusBadRequest {
				t.Fatalf("import returned %d, want 400: %s", rec.Code, rec.Body)
			}
			if !strings.Contains(rec.Body.String(), "import restricted to the home directory and the projects directory") {
				t.Fatalf("refused with %q, want the import restriction", rec.Body)
			}
		})
	}
}

func TestImportAcceptsFoldersInHomeAndProjects(t *testing.T) {
	folders := newImportFolders(t)
	router := fullRouterForTest(t, folders.projects)

	for _, dir := range []string{
		folders.home,
		filepath.Join(folders.home, "infra"),
		filepath.Join(folders.projects, "demo"),
	} {
		if found := importFolder(t, router, dir); found.Provider != "aws" {
			t.Errorf("import of %s found provider %q, want aws", dir, found.Provider)
		}
	}
}

// Both folders can be links themselves.
func TestImportAcceptsLinkedHomeAndProjects(t *testing.T) {
	folders := newImportFolders(t)
	home := filepath.Join(folders.root, "linked-home")
	projects := filepath.Join(folders.root, "linked-projects")
	linkFolder(t, folders.home, home)
	linkFolder(t, folders.projects, projects)
	useHome(t, home)
	router := fullRouterForTest(t, projects)

	for _, dir := range []string{
		filepath.Join(home, "infra"),
		filepath.Join(folders.home, "infra"),
		filepath.Join(projects, "demo"),
		filepath.Join(folders.projects, "demo"),
	} {
		if found := importFolder(t, router, dir); found.Provider != "aws" {
			t.Errorf("import of %s found provider %q, want aws", dir, found.Provider)
		}
	}
}

// A service can run without a home folder. The projects folder still works
// then, and nothing else does.
func TestImportWithoutHomeUsesTheProjectsFolder(t *testing.T) {
	folders := newImportFolders(t)
	useHome(t, "")
	router := fullRouterForTest(t, folders.projects)

	if found := importFolder(t, router, filepath.Join(folders.projects, "demo")); found.Provider != "aws" {
		t.Errorf("import found provider %q, want aws", found.Provider)
	}
	rec := postJSON(t, router, "/api/import", map[string]string{"path": filepath.Join(folders.home, "infra")})
	if rec.Code != http.StatusBadRequest {
		t.Errorf("import outside the projects folder returned %d, want 400: %s", rec.Code, rec.Body)
	}
}
