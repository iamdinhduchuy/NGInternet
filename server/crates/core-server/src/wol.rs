use crate::error::AppError;
use tokio::net::UdpSocket;

/// Builds a 102-byte Wake-on-LAN Magic Packet (`0xFF * 6` followed by `MAC * 16`).
pub fn build_magic_packet(mac: &str) -> Result<[u8; 102], AppError> {
    let octets = parse_mac(mac)?;
    let mut packet = [0u8; 102];
    packet[..6].fill(0xFF);
    for chunk in packet[6..].as_chunks_mut::<6>().0 {
        chunk.copy_from_slice(&octets);
    }
    Ok(packet)
}

pub async fn send_magic_packet(mac: &str) -> Result<(), AppError> {
    let packet = build_magic_packet(mac)?;
    let socket = UdpSocket::bind("0.0.0.0:0")
        .await
        .map_err(|err| AppError::Internal(format!("WOL bind failed: {err}")))?;
    socket
        .set_broadcast(true)
        .map_err(|err| AppError::Internal(format!("WOL broadcast flag failed: {err}")))?;
    socket
        .send_to(&packet, "255.255.255.255:9")
        .await
        .map_err(|err| AppError::Internal(format!("WOL send failed: {err}")))?;
    Ok(())
}

fn parse_mac(mac: &str) -> Result<[u8; 6], AppError> {
    let parts: Vec<&str> = mac.split([':', '-']).collect();
    if parts.len() != 6 {
        return Err(AppError::BadRequest(format!("Invalid MAC address '{mac}'")));
    }
    let mut out = [0u8; 6];
    for (idx, part) in parts.iter().enumerate() {
        out[idx] = u8::from_str_radix(part, 16)
            .map_err(|_| AppError::BadRequest(format!("Invalid MAC octet '{part}'")))?;
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::build_magic_packet;

    #[test]
    fn builds_valid_102_byte_magic_packet() {
        let packet = build_magic_packet("aa:bb:cc:11:22:33").expect("valid mac");
        assert_eq!(&packet[..6], &[0xFF; 6]);
        for chunk in packet[6..].as_chunks::<6>().0 {
            assert_eq!(chunk, &[0xAA, 0xBB, 0xCC, 0x11, 0x22, 0x33]);
        }
    }

    #[test]
    fn rejects_malformed_mac() {
        assert!(build_magic_packet("aa:bb:cc").is_err());
    }
}
