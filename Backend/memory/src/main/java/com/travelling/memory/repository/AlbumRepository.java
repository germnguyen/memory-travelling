package com.travelling.memory.repository;

import com.travelling.memory.domain.Album;
import com.travelling.memory.domain.Visibility;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface AlbumRepository extends JpaRepository<Album, UUID> {
    List<Album> findByUserId(UUID userId);
    List<Album> findByUserIdOrderByCreatedAtDesc(UUID userId);
    List<Album> findByVisibility(Visibility visibility);
    List<Album> findByVisibilityOrderByCreatedAtDesc(Visibility visibility);
    Optional<Album> findByShareToken(String shareToken);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = "DELETE FROM album_memories WHERE memory_id = :memoryId", nativeQuery = true)
    int detachMemoryFromAllAlbums(@Param("memoryId") UUID memoryId);
}

