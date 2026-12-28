package importer

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// writeFiles creates the given files (path relative to dir -> content).
func writeFiles(t *testing.T, dir string, files map[string]string) {
	t.Helper()
	for name, content := range files {
		path := filepath.Join(dir, name)
		if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
			t.Fatalf("create folder for %s: %v", name, err)
		}
		if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
			t.Fatalf("write %s: %v", name, err)
		}
	}
}

// The web interface calls .map and .length on these lists. A nil slice is
// encoded as null, and that used to blank the whole page.
func TestBrowseDirEncodesEmptyFolderAsEmptyList(t *testing.T) {
	home := t.TempDir()
	t.Setenv("HOME", home)
	t.Setenv("USERPROFILE", home)

	entries, err := BrowseDir(home)
	if err != nil {
		t.Fatalf("browse: %v", err)
	}
	encoded, err := json.Marshal(entries)
	if err != nil {
		t.Fatalf("encode entries: %v", err)
	}
	if string(encoded) != "[]" {
		t.Fatalf("empty folder encoded as %s, want []", encoded)
	}
}

// setHome makes dir the home folder for the rest of the test.
func setHome(t *testing.T, dir string) {
	t.Helper()
	t.Setenv("HOME", dir)
	t.Setenv("USERPROFILE", dir)
}

func symlink(t *testing.T, target, link string) {
	t.Helper()
	if err := os.Symlink(target, link); err != nil {
		t.Skipf("cannot create links here: %v", err)
	}
}

func TestBrowseDirRefusesFoldersOutsideHome(t *testing.T) {
	root := t.TempDir()
	home := filepath.Join(root, "home")
	writeFiles(t, root, map[string]string{
		"home/infra/main.tf": "",
		"home-two/secret.tf": "",
		"other/secret.tf":    "",
	})
	symlink(t, filepath.Join(root, "other"), filepath.Join(home, "link-out"))
	symlink(t, filepath.VolumeName(root)+string(filepath.Separator), filepath.Join(home, "link-to-root"))
	setHome(t, home)

	tests := []struct {
		name string
		dir  string
	}{
		{name: "unrelated folder", dir: filepath.Join(root, "other")},
		{name: "parent of home", dir: root},
		// Refused like any other, so that the answer doesn't tell what exists there.
		{name: "missing folder", dir: filepath.Join(root, "missing")},
		{name: "name starts like home", dir: filepath.Join(root, "home-two")},
		{name: "dots leading out", dir: home + "/infra/../../home-two"},
		{name: "link leading out", dir: filepath.Join(home, "link-out")},
		{name: "link to the file system root", dir: filepath.Join(home, "link-to-root")},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			entries, err := BrowseDir(tt.dir)
			if err == nil {
				t.Fatalf("listed %d entries of a folder outside the home folder", len(entries))
			}
			if !strings.Contains(err.Error(), "restricted to home directory") {
				t.Fatalf("refused with %q, want the home directory restriction", err)
			}
		})
	}
}

// Without a home folder there is nothing to compare with. That must not turn
// the limit off.
func TestBrowseDirRefusesWithoutHome(t *testing.T) {
	dir := t.TempDir()
	setHome(t, "")

	if _, err := BrowseDir(dir); err == nil {
		t.Fatal("listed a folder although the home folder is unknown")
	}
}

// The home folder itself can be a link, and links that stay inside it are
// fine. The answer keeps the paths the way they were asked for.
func TestBrowseDirFollowsLinksInsideHome(t *testing.T) {
	root := t.TempDir()
	writeFiles(t, root, map[string]string{"real-home/infra/main.tf": ""})
	home := filepath.Join(root, "home")
	symlink(t, filepath.Join(root, "real-home"), home)
	symlink(t, filepath.Join(home, "infra"), filepath.Join(home, "link-inside"))
	setHome(t, home)

	for _, name := range []string{"infra", "link-inside"} {
		t.Run(name, func(t *testing.T) {
			dir := filepath.Join(home, name)
			entries, err := BrowseDir(dir)
			if err != nil {
				t.Fatalf("browse: %v", err)
			}
			if len(entries) != 1 || entries[0].Path != filepath.Join(dir, "main.tf") {
				t.Fatalf("got %+v, want only %s", entries, filepath.Join(dir, "main.tf"))
			}
		})
	}
}

func TestScanProjectAlwaysEncodesLists(t *testing.T) {
	tests := []struct {
		name  string
		files map[string]string
	}{
		{name: "empty folder"},
		{
			name: "terraform project without links",
			files: map[string]string{
				"main.tf": "resource \"aws_s3_bucket\" \"logs\" {\n  bucket = \"example-logs\"\n}\n",
			},
		},
		{
			name: "ansible project",
			files: map[string]string{
				"site.yml": "- hosts: all\n  tasks:\n    - name: install nginx\n      apt:\n        name: nginx\n",
			},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			dir := t.TempDir()
			writeFiles(t, dir, tt.files)

			project, err := ScanProject(dir)
			if err != nil {
				t.Fatalf("scan: %v", err)
			}
			encoded, err := json.Marshal(project)
			if err != nil {
				t.Fatalf("encode project: %v", err)
			}
			var fields map[string]json.RawMessage
			if err := json.Unmarshal(encoded, &fields); err != nil {
				t.Fatalf("decode project: %v", err)
			}
			for _, list := range []string{"files", "resources", "edges"} {
				if got := string(fields[list]); len(got) == 0 || got[0] != '[' {
					t.Errorf("%s encoded as %q, want a list", list, got)
				}
			}
		})
	}
}
