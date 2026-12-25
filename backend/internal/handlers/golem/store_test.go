package golem

import (
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"
)

// storeEnv drives a store with builds that are plain directories, so a test
// decides when each load finishes and whether it fails.
type storeEnv struct {
	*store
	root  string
	clock *fakeClock
}

func newStoreEnv(t *testing.T) *storeEnv {
	t.Helper()
	clock := &fakeClock{now: time.Date(2026, 12, 1, 0, 0, 0, 0, time.UTC)}
	s := newStore()
	s.now = clock.Now
	return &storeEnv{store: s, root: t.TempDir(), clock: clock}
}

func (e *storeEnv) load(rel ghRelease) (*build, error) {
	dir := filepath.Join(e.root, rel.TagName)
	if err := os.Mkdir(dir, 0o700); err != nil {
		return nil, err
	}
	return &build{tag: rel.TagName, dir: dir}, nil
}

func (e *storeEnv) mustGet(t *testing.T, tag string, isDefault bool) {
	t.Helper()
	if _, err := e.get(ghRelease{TagName: tag}, isDefault, e.load); err != nil {
		t.Fatalf("get(%s, default=%v) = %v, want a build", tag, isDefault, err)
	}
}

// startSlow begins a load and returns once it is in flight. The returned
// function lets it finish and waits for the result.
func (e *storeEnv) startSlow(t *testing.T, tag string, isDefault bool) (finish func()) {
	t.Helper()
	started, release, done := make(chan struct{}), make(chan struct{}), make(chan error, 1)
	go func() {
		_, err := e.get(ghRelease{TagName: tag}, isDefault, func(r ghRelease) (*build, error) {
			close(started)
			<-release
			return e.load(r)
		})
		done <- err
	}()
	<-started
	return func() {
		t.Helper()
		close(release)
		if err := <-done; err != nil {
			t.Fatalf("slow load of %s = %v, want a build", tag, err)
		}
	}
}

func (e *storeEnv) wantOnDisk(t *testing.T, tags ...string) {
	t.Helper()
	entries, err := os.ReadDir(e.root)
	if err != nil {
		t.Fatal(err)
	}
	got := map[string]bool{}
	for _, entry := range entries {
		got[entry.Name()] = true
	}
	for _, tag := range tags {
		if !got[tag] {
			t.Errorf("%s is not on disk, want %v on disk, got %v", tag, tags, got)
		}
		if e.resident(tag) == nil {
			t.Errorf("%s is not resident, want it served", tag)
		}
	}
	if len(got) != len(tags) {
		t.Errorf("on disk: %v, want only %v", got, tags)
	}
}

func TestStore_AFailedLoadKeepsTheBuildItWouldHaveReplaced(t *testing.T) {
	for _, isDefault := range []bool{false, true} {
		e := newStoreEnv(t)
		e.mustGet(t, tagB, true)
		e.mustGet(t, tagA, false)
		e.clock.Advance(otherLoadInterval + time.Second)

		boom := errors.New("bad checksum")
		_, err := e.get(ghRelease{TagName: tagC}, isDefault, func(ghRelease) (*build, error) { return nil, boom })
		if !errors.Is(err, boom) {
			t.Fatalf("get(%s, default=%v) = %v, want %v", tagC, isDefault, err, boom)
		}
		e.wantOnDisk(t, tagB, tagA)
	}
}

func TestStore_OverlappingLoadsLeaveNoOrphanOnDisk(t *testing.T) {
	e := newStoreEnv(t)
	e.mustGet(t, tagC, true)
	finishA := e.startSlow(t, tagA, false)
	e.clock.Advance(otherLoadInterval + time.Second)
	e.mustGet(t, tagB, false)
	finishA()
	e.wantOnDisk(t, tagC, tagA)
}

func TestStore_TheFirstDefaultKeepsAnExplicitBuild(t *testing.T) {
	e := newStoreEnv(t)
	e.mustGet(t, tagA, false)
	e.mustGet(t, tagC, true)
	e.wantOnDisk(t, tagC, tagA)
}

func TestStore_AnOlderDefaultFinishingLateDoesNotReplaceANewerOne(t *testing.T) {
	e := newStoreEnv(t)
	finishB := e.startSlow(t, tagB, true)
	e.mustGet(t, tagC, true)
	finishB()
	if got := e.lastGood(); got == nil || got.tag != tagC {
		t.Errorf("default build after the late load = %+v, want %s", got, tagC)
	}
	e.wantOnDisk(t, tagC, tagB)
}
