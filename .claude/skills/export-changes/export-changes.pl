#!/usr/bin/perl
# Helper for the export-changes skill. Run from the unity-local root in Git Bash.
#   perl export-changes.pl list    <base> -- <paths>
#   perl export-changes.pl build   <base> <notes-folder> <out.md> -- <paths>
#   perl export-changes.pl check   <base> <file.md> -- <paths>
#   perl export-changes.pl prepare <base> <file.md> <code-folder>
#   perl export-changes.pl compare <base> -- <paths>
#   perl export-changes.pl clean
# Only build, prepare and clean write anything: the out file and the .export-trial folder.
use strict;
use warnings;
use File::Basename;
use File::Copy;
use File::Find;
use File::Path qw(make_path remove_tree);
use Digest::MD5;

my $TRIAL = '.export-trial';
my $FENCE = '`````';
my $HERE = dirname(__FILE__);

die "Run this from the unity-local root.\n" unless -d '.git' && -f 'CLAUDE.md';
my $cmd = shift @ARGV // '';
my (@args, @paths);
while (@ARGV) {
  my $a = shift @ARGV;
  if ($a eq '--') { @paths = @ARGV; last; }
  push @args, $a;
}

sub git {
  open my $h, '-|', 'git', '-c', 'core.autocrlf=false', '-c', 'core.safecrlf=false', '-c', 'core.quotepath=false', @_ or die "git failed: $!\n";
  binmode $h;
  my @out = <$h>;
  close $h or die "git $_[0] failed\n";
  s/\r?\n\z// for @out;
  return @out;
}

sub slurp {
  my $f = shift;
  open my $h, '<', $f or die "Cannot read $f: $!\n";
  binmode $h;
  local $/;
  my $t = <$h>;
  return $t // '';
}

# Line endings and a missing last newline are not real differences.
sub normal {
  my $t = shift;
  $t =~ s/\r\n/\n/g;
  $t =~ s/\n+\z//;
  return $t;
}

# Names the method, function or class around a change, to help find the place in newer code.
sub near {
  my ($base, $cur, $line) = @_;
  return 'top of file' if $line <= 5 || $cur->{kind} eq 'new';
  return 'use the code lines below to find the place' unless $cur->{path} =~ /\.(ts|js)$/;
  $cur->{old} ||= [git('show', "$base:$cur->{path}")];
  my $method = '';
  for (my $i = $line - 2; $i >= 0; $i--) {
    my $l = $cur->{old}[$i];
    if (!$method && $l =~ /^  (?:(?:public|private|protected|static|async) +)*(\w+) *\([^;]*\{\s*$/ && $1 !~ /^(if|for|while|switch|catch|return)$/) { $method = "$1() in "; }
    return "$method$l" if $l =~ /^(export|const|function|class)\b/ && $l =~ /[{\[(]\s*$/;
  }
  return $method ? "${method}this file" : 'use the code lines below to find the place';
}

# Every changed file: { path, kind (edit/new/delete), lines (hunk text) }, new untracked files included.
sub changes {
  my $base = shift;
  die "Give the paths after --\n" unless @paths;
  my @list;
  my ($cur, $old, $seen, $at);
  for (git('diff', '--no-ext-diff', '--no-color', '--no-renames', '-U4', $base, '--', @paths)) {
    if (m{^diff --git a/(.+) b/\1$}) { $cur = { path => $1, kind => 'edit', lines => [], hunk => 0 }; push @list, $cur; next; }
    die "Binary file cannot be exported: $cur->{path}\n" if /^Binary files /;
    if (/^@@ -(\d+)/) { $cur->{hunk} = 1; $old = $1; $seen = 0; push @{$cur->{lines}}, ''; $at = $#{$cur->{lines}}; next; }
    if (!$cur->{hunk}) {
      $cur->{kind} = 'new' if /^new file mode/;
      $cur->{kind} = 'delete' if /^deleted file mode/;
      next;
    }
    next if /^\\ No newline/;
    if (!$seen && /^[+-]/) { $seen = 1; $cur->{lines}[$at] = '@@ near: ' . near($base, $cur, $old) . ' @@'; }
    $old++ unless /^\+/;
    push @{$cur->{lines}}, $_;
  }
  for my $p (git('ls-files', '--others', '--exclude-standard', '--', @paths)) {
    die "Binary file cannot be exported: $p\n" if -B $p && -s $p;
    push @list, { path => $p, kind => 'new', lines => ['@@ near: top of file @@', map { "+$_" } split /\n/, normal(slurp($p)), -1] };
  }
  die "No changes found for these paths.\n" unless @list;
  return @list;
}

sub marked { return grep { /^[+-]/ } @{$_[0]}; }

sub check {
  my ($base, $md) = @_;
  my %real = map { $_->{path} => $_ } changes($base);
  my (%file, $cur, $in);
  for (split /\n/, normal(slurp($md))) {
    if ($in) { if ($_ eq $FENCE) { $in = 0 } else { push @{$cur->{lines}}, $_ } next; }
    if (/^File: `(.+)`$/) { $cur = { lines => [], kind => '' }; $file{$1} = $cur; next; }
    if (/^Change: (\w+)$/ && $cur) { $cur->{kind} = $1; next; }
    $in = 1 if $_ eq $FENCE . 'diff';
  }
  my $bad = 0;
  for my $p (sort keys %real) {
    if (!$file{$p}) { print "MISSING FILE  $p\n"; $bad++; next; }
    if ($file{$p}{kind} ne $real{$p}{kind}) { print "WRONG KIND  $p\n"; $bad++; }
    if (join("\n", @{$file{$p}{lines}}) ne join("\n", @{$real{$p}{lines}})) { print "DIFFERENT TEXT  $p\n"; $bad++; }
  }
  for my $p (sort keys %file) { if (!$real{$p}) { print "EXTRA FILE  $p\n"; $bad++; } }
  if (normal(slurp($md)) =~ /[^\x00-\x7F]/) { print "NOTE  the file contains non-ASCII text\n"; }
  my @all = map { marked($_->{lines}) } values %real;
  printf "%s: %d files, %d added, %d removed\n", $bad ? 'CHECK FAILED' : 'CHECK PASSED', scalar(keys %real), scalar(grep { /^\+/ } @all), scalar(grep { /^-/ } @all);
  return $bad;
}

sub md5 { return Digest::MD5::md5_hex(slurp($_[0])); }

sub trial_files {
  my %f;
  find({ no_chdir => 1, wanted => sub { $f{substr($_, length("$TRIAL/code/"))} = 1 if -f $_ } }, "$TRIAL/code");
  return %f;
}

if ($cmd eq 'list') {
  for (changes($args[0])) {
    my @m = marked($_->{lines});
    printf "%-6s +%-4d -%-4d %s\n", $_->{kind}, scalar(grep { /^\+/ } @m), scalar(grep { /^-/ } @m), $_->{path};
  }
}
elsif ($cmd eq 'build') {
  my ($base, $notes, $out) = @args;
  my %why;
  for (split /\n/, normal(slurp("$notes/purposes.txt"))) { next unless /\S/; my ($p, $w) = split /\|/, $_, 2; $why{$p} = $w; }
  my @list = changes($base);
  my @all = map { marked($_->{lines}) } @list;
  my $n = 0;
  my $body = '';
  for (@list) {
    my $w = delete $why{$_->{path}} or die "No purpose written for $_->{path}\n";
    $n++;
    $body .= "### $n. " . basename($_->{path}) . "\n\nFile: `$_->{path}`\nChange: $_->{kind}\n\nPurpose: $w\n\n${FENCE}diff\n" . join("\n", @{$_->{lines}}) . "\n$FENCE\n\n";
  }
  die "Purposes for files that did not change: " . join(', ', keys %why) . "\n" if %why;
  my %v = (
    FILES => scalar(@list), NEW => scalar(grep { $_->{kind} eq 'new' } @list), DELETED => scalar(grep { $_->{kind} eq 'delete' } @list),
    ADDED => scalar(grep { /^\+/ } @all), REMOVED => scalar(grep { /^-/ } @all), CHANGES => $body,
    map { (uc $_ => normal(slurp("$notes/$_.md"))) } qw(background prerequisites checks tests)
  );
  my $t = normal(slurp("$HERE/template.md"));
  $t =~ s/\{\{([A-Z]+)\}\}/exists $v{$1} ? $v{$1} : die "Unknown placeholder $1\n"/ge;
  open my $h, '>', $out or die "Cannot write $out: $!\n";
  binmode $h;
  print $h "$t\n";
  close $h;
  exit(check($base, $out) ? 1 : 0);
}
elsif ($cmd eq 'check') { exit(check(@args) ? 1 : 0); }
elsif ($cmd eq 'prepare') {
  my ($base, $md, $folder) = @args;
  die "$TRIAL already exists. Run clean first.\n" if -e $TRIAL;
  die "Bad folder\n" if !$folder || $folder =~ /[^\w.\/-]/ || $base =~ /[^\w.\/~^-]/;
  make_path("$TRIAL/code");
  system('bash', '-o', 'pipefail', '-c', 'git -c core.autocrlf=false archive "$1" -- "$2" | tar -x -C "$3"', 'x', $base, $folder, "$TRIAL/code") == 0 or die "Could not copy the old code\n";
  copy($md, "$TRIAL/instructions.md") or die "Could not copy $md: $!\n";
  my %f = trial_files();
  open my $h, '>', "$TRIAL/manifest.txt" or die $!;
  print $h md5("$TRIAL/code/$_"), " $_\n" for sort keys %f;
  close $h;
  print "Prepared $TRIAL with ", scalar(keys %f), " files from $base\n";
}
elsif ($cmd eq 'compare') {
  my %real = map { $_->{path} => $_ } changes($args[0]);
  my %old = map { my ($m, $p) = split / /, $_, 2; $p => $m } split /\n/, normal(slurp("$TRIAL/manifest.txt"));
  my %now = trial_files();
  my ($ok, $bad) = (0, 0);
  for my $p (sort keys %real) {
    my $f = "$TRIAL/code/$p";
    my $same = $real{$p}{kind} eq 'delete' ? !-e $f : -f $f && normal(slurp($f)) eq normal(slurp($p));
    if ($same) { $ok++ } else { print "DIFFERENT  $p\n"; $bad++; }
  }
  for my $p (sort keys %now) { next if $real{$p}; if (!$old{$p} || $old{$p} ne md5("$TRIAL/code/$p")) { print "UNEXPECTED CHANGE  $p\n"; $bad++; } }
  for my $p (sort keys %old) { if (!$real{$p} && !$now{$p}) { print "UNEXPECTED DELETE  $p\n"; $bad++; } }
  printf "%s: %d of %d files match\n", $bad ? 'TRIAL FAILED' : 'TRIAL PASSED', $ok, scalar(keys %real);
  exit($bad ? 1 : 0);
}
elsif ($cmd eq 'clean') { remove_tree($TRIAL) if -d $TRIAL; print -e $TRIAL ? "Could not remove $TRIAL\n" : "Removed $TRIAL\n"; }
else { die "Unknown command. See the top of this file.\n"; }
