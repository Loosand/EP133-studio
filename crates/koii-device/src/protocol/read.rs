use super::{DeviceError, Node, error, size_at, text, word};

enum Phase {
    Open,
    Pages {
        info: Node,
        page: u16,
        data: Vec<u8>,
    },
    Done,
}

/// Read exactly the bytes declared by the device, without sending a request past EOF.
pub struct FileRead {
    node: u16,
    limit: usize,
    phase: Phase,
    resume: Option<Vec<u8>>,
}

impl FileRead {
    pub fn new(node: u16, limit: usize) -> Self {
        Self {
            node,
            limit,
            phase: Phase::Open,
            resume: None,
        }
    }

    /// Reopen the node at the byte offset following a captured prefix.
    pub fn resume(node: u16, size: u32, prefix: Vec<u8>) -> Result<Self, DeviceError> {
        if prefix.is_empty() || prefix.len() >= size as usize {
            return Err(error("invalid file read checkpoint"));
        }
        let mut reader = Self::new(node, size as usize);
        reader.resume = Some(prefix);
        Ok(reader)
    }

    /// Return the bytes accepted so far.
    pub fn checkpoint(&self) -> Option<&[u8]> {
        match &self.phase {
            Phase::Pages { data, .. } if !data.is_empty() => Some(data),
            _ => None,
        }
    }

    pub fn reading_pages(&self) -> bool {
        matches!(self.phase, Phase::Pages { .. })
    }

    pub fn request(&self) -> Result<Vec<u8>, DeviceError> {
        let [n1, n0] = self.node.to_be_bytes();
        match self.phase {
            Phase::Open => {
                let offset = self.resume.as_ref().map_or(0, |prefix| prefix.len() as u32);
                let mut request = vec![0x03, 0x00, n1, n0];
                request.extend_from_slice(&offset.to_be_bytes());
                Ok(request)
            }
            Phase::Pages { page, .. } => {
                let [p1, p0] = page.to_be_bytes();
                Ok(vec![0x03, 0x01, p1, p0])
            }
            Phase::Done => Err(error("the file read has already ended")),
        }
    }

    pub fn receive(&mut self, reply: &[u8]) -> Result<Option<(Vec<u8>, Node)>, DeviceError> {
        let (info, page, mut data) = match std::mem::replace(&mut self.phase, Phase::Done) {
            Phase::Open => {
                if reply.len() < 7 {
                    return Err(error(format!("couldn't open node {}", self.node)));
                }
                let mut info = Node {
                    id: self.node,
                    flags: reply[2],
                    bytes: size_at(reply, 3),
                    name: text(&reply[7..]),
                };
                if info.bytes as usize > self.limit {
                    return Err(error(format!(
                        "node {} exceeds the read size limit",
                        self.node
                    )));
                }
                if let Some(prefix) = self.resume.take() {
                    if info.bytes as usize != self.limit - prefix.len() {
                        return Err(error(format!(
                            "node {} changed size since its checkpoint",
                            self.node
                        )));
                    }
                    info.bytes = self.limit as u32;
                    (info, 0, prefix)
                } else {
                    (info, 0, Vec::new())
                }
            }
            Phase::Pages {
                info,
                page,
                mut data,
            } => {
                if reply.len() < 2 || word(reply) != page {
                    return Err(error(format!(
                        "reading node {} went out of step at page {page}",
                        self.node
                    )));
                }
                if reply.len() == 2 {
                    return Err(error(format!(
                        "node {} ended after {} of the {} bytes it said it holds",
                        self.node,
                        data.len(),
                        info.bytes,
                    )));
                }
                data.extend_from_slice(&reply[2..]);
                if data.len() >= info.bytes as usize {
                    data.truncate(info.bytes as usize);
                    return Ok(Some((data, info)));
                }
                let next = page.checked_add(1).ok_or_else(|| {
                    error(format!("node {} exceeded the EP-133 page limit", self.node))
                })?;
                (info, next, data)
            }
            Phase::Done => return Err(error("the file read has already ended")),
        };
        if info.bytes == 0 {
            return Ok(Some((std::mem::take(&mut data), info)));
        }
        self.phase = Phase::Pages { info, page, data };
        Ok(None)
    }
}
