use uuid::Uuid;

pub fn new_uuid() -> Uuid {
    Uuid::new_v4()
}

pub fn uuid_from_str(value: &str) -> Result<Uuid, uuid::Error> {
    Uuid::parse_str(value)
}
