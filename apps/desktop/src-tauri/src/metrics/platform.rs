use sysinfo::Pid;

#[cfg(target_os = "macos")]
#[repr(C)]
struct RusageInfoV2 {
    ri_uuid: [u8; 16],
    ri_user_time: u64,
    ri_system_time: u64,
    ri_pkg_idle_wkups: u64,
    ri_interrupt_wkups: u64,
    ri_pageins: u64,
    ri_wired_size: u64,
    ri_resident_size: u64,
    ri_phys_footprint: u64,
    ri_proc_start_abstime: u64,
    ri_proc_exit_abstime: u64,
    ri_child_user_time: u64,
    ri_child_system_time: u64,
    ri_child_pkg_idle_wkups: u64,
    ri_child_interrupt_wkups: u64,
    ri_child_pageins: u64,
    ri_child_elapsed_abstime: u64,
    ri_diskio_bytesread: u64,
    ri_diskio_byteswritten: u64,
}

#[cfg(target_os = "macos")]
extern "C" {
    fn proc_pid_rusage(pid: i32, flavor: i32, buffer: *mut RusageInfoV2) -> i32;
}

/// Returns the true physical memory footprint on macOS (matching Activity Monitor's "Memory" column),
/// excluding shared OS framework pages counted in raw RSS.
#[cfg(target_os = "macos")]
fn macos_phys_footprint_bytes(pid: u32) -> Option<u64> {
    const RUSAGE_INFO_V2: i32 = 2;
    let mut info = std::mem::MaybeUninit::<RusageInfoV2>::zeroed();
    let rc = unsafe { proc_pid_rusage(pid as i32, RUSAGE_INFO_V2, info.as_mut_ptr()) };
    if rc == 0 {
        let val = unsafe { info.assume_init().ri_phys_footprint };
        if val > 0 {
            return Some(val);
        }
    }
    None
}

pub(super) fn process_memory_bytes(pid: Pid, fallback_rss: u64) -> u64 {
    #[cfg(target_os = "macos")]
    {
        if let Some(fp) = macos_phys_footprint_bytes(pid.as_u32()) {
            return fp;
        }
    }
    // PSS splits shared pages between processes, so summing the tree does not double-count them.
    #[cfg(target_os = "linux")]
    if let Some(pss) = linux_pss_bytes(pid.as_u32()) {
        return pss;
    }
    #[cfg(not(any(target_os = "macos", target_os = "linux")))]
    let _ = pid;
    fallback_rss
}

#[cfg(target_os = "linux")]
fn linux_pss_bytes(pid: u32) -> Option<u64> {
    let rollup = std::fs::read_to_string(format!("/proc/{pid}/smaps_rollup")).ok()?;
    let line = rollup.lines().find_map(|line| line.strip_prefix("Pss:"))?;
    let kib: u64 = line.trim().strip_suffix("kB")?.trim().parse().ok()?;
    Some(kib * 1024)
}

#[cfg(all(test, target_os = "linux"))]
mod linux_tests {
    use super::*;

    #[test]
    fn reads_linux_pss_for_current_process() {
        assert!(linux_pss_bytes(std::process::id()).is_some_and(|b| b > 0));
    }
}

#[cfg(all(test, target_os = "macos"))]
mod tests {
    use super::*;

    #[test]
    fn reads_macos_phys_footprint_for_current_process() {
        let fp = macos_phys_footprint_bytes(std::process::id());
        assert!(fp.is_some_and(|b| b > 0));
    }
}
